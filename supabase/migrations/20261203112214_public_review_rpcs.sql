-- Least-privilege table grants & validated public RPC functions for /r/[code] diner flow.
-- Allows unauthenticated diners to scan, rate, and submit private feedback using only the publishable key,
-- without exposing any private tables to anon SELECT/INSERT/UPDATE/DELETE.

grant usage on schema public to anon, authenticated;

revoke all on all tables in schema public from public, anon;
grant select, insert, update, delete on
  public.profiles,
  public.businesses,
  public.client_business,
  public.tags,
  public.tag_versions,
  public.audit_log
to authenticated;

grant select on
  public.scan_events,
  public.ratings,
  public.google_clicks
to authenticated;

grant select, update on public.private_feedback to authenticated;

-- Public home launcher: returns only active business names, brand colors, and short codes
create or replace function public.list_public_business_links()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(row_data order by created_at asc),
    '[]'::jsonb
  )
  from (
    select distinct on (b.id)
      b.created_at,
      jsonb_build_object(
        'businessId', b.id,
        'businessName', b.name,
        'brandColor', b.brand_color,
        'code', t.code
      ) as row_data
    from public.businesses b
    inner join public.tags t on t.business_id = b.id
    where b.status = 'active'
      and t.status = 'active'
    order by b.id, t.created_at asc
  ) sub;
$$;

-- Public tag lookup by short code (never returns feedback_email or private tables)
create or replace function public.get_public_tag(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'tag', jsonb_build_object(
      'id', t.id,
      'businessId', t.business_id,
      'code', t.code,
      'label', t.label,
      'status', t.status,
      'destinationOverride', t.destination_override,
      'createdAt', t.created_at
    ),
    'business', jsonb_build_object(
      'id', b.id,
      'name', b.name,
      'placeId', b.place_id,
      'reviewUrl', b.review_url,
      'useExternalReviewUrl', b.use_external_review_url,
      'logoUrl', b.logo_url,
      'brandColor', b.brand_color,
      'lowRatingThreshold', b.low_rating_threshold,
      'mode', b.mode,
      'feedbackEmail', null,
      'status', b.status,
      'createdAt', b.created_at
    )
  )
  from public.tags t
  inner join public.businesses b on b.id = t.business_id
  where t.code = trim(p_code)
  limit 1;
$$;

-- Logs a scan event for an active tag/business and returns the new scan_id
create or replace function public.log_public_scan(
  p_code text,
  p_device text default 'Unknown',
  p_os text default 'Unknown',
  p_session_id text default null
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tag_id uuid;
  v_business_id uuid;
  v_scan_id bigint;
begin
  select t.id, t.business_id
  into v_tag_id, v_business_id
  from public.tags t
  inner join public.businesses b on b.id = t.business_id
  where t.code = trim(p_code)
    and t.status = 'active'
    and b.status = 'active'
  limit 1;

  if v_tag_id is null then
    return null;
  end if;

  insert into public.scan_events (tag_id, business_id, source, device, os, session_id)
  values (
    v_tag_id,
    v_business_id,
    'direct',
    left(coalesce(p_device, 'Unknown'), 64),
    left(coalesce(p_os, 'Unknown'), 64),
    coalesce(nullif(trim(p_session_id), ''), gen_random_uuid()::text)
  )
  returning id into v_scan_id;

  return v_scan_id;
end;
$$;

-- Records a Google click when a business operates in Direct redirect mode
create or replace function public.log_public_direct_click(
  p_code text,
  p_scan_id bigint default null
)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tag_id uuid;
  v_business_id uuid;
  v_click_id bigint;
begin
  select t.id, t.business_id
  into v_tag_id, v_business_id
  from public.tags t
  inner join public.businesses b on b.id = t.business_id
  where t.code = trim(p_code)
    and t.status = 'active'
    and b.status = 'active'
  limit 1;

  if v_tag_id is null then
    return null;
  end if;

  insert into public.google_clicks (scan_id, tag_id, business_id)
  values (p_scan_id, v_tag_id, v_business_id)
  returning id into v_click_id;

  return v_click_id;
end;
$$;

-- Records a 1-5 star rating and routes <= threshold to internal feedback or > threshold to Google
create or replace function public.record_public_rating(
  p_code text,
  p_scan_id bigint default null,
  p_stars integer default 5
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tag public.tags%rowtype;
  v_biz public.businesses%rowtype;
  v_routed_to text;
  v_rating_id bigint;
  v_next_url text;
  v_is_external boolean := false;
begin
  if p_stars is null or p_stars < 1 or p_stars > 5 then
    raise exception 'stars must be between 1 and 5';
  end if;

  select t.*
  into v_tag
  from public.tags t
  where t.code = trim(p_code)
    and t.status = 'active'
  limit 1;

  if v_tag.id is null then
    return null;
  end if;

  select b.*
  into v_biz
  from public.businesses b
  where b.id = v_tag.business_id
    and b.status = 'active'
  limit 1;

  if v_biz.id is null then
    return null;
  end if;

  if p_stars <= v_biz.low_rating_threshold then
    v_routed_to := 'internal';
  else
    v_routed_to := 'google';
  end if;

  insert into public.ratings (scan_id, tag_id, business_id, stars, routed_to)
  values (p_scan_id, v_tag.id, v_biz.id, p_stars::smallint, v_routed_to)
  returning id into v_rating_id;

  if v_routed_to = 'internal' then
    v_next_url := '/r/' || v_tag.code || '/feedback?rating=' || p_stars::text
      || case when p_scan_id is not null and p_scan_id > 0 then '&scanId=' || p_scan_id::text else '' end;
    v_is_external := false;
  else
    insert into public.google_clicks (scan_id, tag_id, business_id)
    values (p_scan_id, v_tag.id, v_biz.id);

    if v_tag.destination_override is not null and length(trim(v_tag.destination_override)) > 0 then
      v_next_url := v_tag.destination_override;
      v_is_external := true;
    elsif v_biz.use_external_review_url and v_biz.review_url is not null and length(trim(v_biz.review_url)) > 0 then
      v_next_url := v_biz.review_url;
      v_is_external := true;
    else
      v_next_url := '/demo/google/' || v_tag.code || '?stars=' || p_stars::text
        || case when p_scan_id is not null and p_scan_id > 0 then '&scanId=' || p_scan_id::text else '' end;
      v_is_external := false;
    end if;
  end if;

  return jsonb_build_object(
    'rating', jsonb_build_object(
      'id', v_rating_id,
      'stars', p_stars,
      'routedTo', v_routed_to
    ),
    'nextUrl', v_next_url,
    'isExternal', v_is_external
  );
end;
$$;

-- Stores private feedback for a rating
create or replace function public.submit_public_feedback(
  p_code text,
  p_scan_id bigint default null,
  p_rating integer default 2,
  p_message text default '',
  p_contact_name text default null,
  p_contact_info text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tag_id uuid;
  v_business_id uuid;
  v_clean_message text;
  v_fb public.private_feedback%rowtype;
begin
  v_clean_message := trim(coalesce(p_message, ''));
  if length(v_clean_message) < 2 or length(v_clean_message) > 2000 then
    raise exception 'message must be between 2 and 2000 characters';
  end if;

  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'rating must be between 1 and 5';
  end if;

  select t.id, t.business_id
  into v_tag_id, v_business_id
  from public.tags t
  where t.code = trim(p_code)
  limit 1;

  if v_tag_id is null then
    return null;
  end if;

  insert into public.private_feedback (
    business_id, tag_id, scan_id, rating, message, contact_name, contact_info, status
  )
  values (
    v_business_id,
    v_tag_id,
    p_scan_id,
    p_rating::smallint,
    v_clean_message,
    nullif(left(trim(coalesce(p_contact_name, '')), 120), ''),
    nullif(left(trim(coalesce(p_contact_info, '')), 160), ''),
    'new'
  )
  returning * into v_fb;

  return jsonb_build_object(
    'id', v_fb.id,
    'businessId', v_fb.business_id,
    'tagId', v_fb.tag_id,
    'scanId', v_fb.scan_id,
    'rating', v_fb.rating,
    'message', v_fb.message,
    'contactName', v_fb.contact_name,
    'contactInfo', v_fb.contact_info,
    'status', v_fb.status,
    'ts', v_fb.ts
  );
end;
$$;

grant execute on function public.list_public_business_links() to anon, authenticated;
grant execute on function public.get_public_tag(text) to anon, authenticated;
grant execute on function public.log_public_scan(text, text, text, text) to anon, authenticated;
grant execute on function public.log_public_direct_click(text, bigint) to anon, authenticated;
grant execute on function public.record_public_rating(text, bigint, integer) to anon, authenticated;
grant execute on function public.submit_public_feedback(text, bigint, integer, text, text, text) to anon, authenticated;
