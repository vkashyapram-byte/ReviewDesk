-- Default to live Google Review URL / Place ID routing when configured,
-- falling back cleanly to /r/:code/thanks when a business has not connected Google yet.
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
      v_next_url := trim(v_tag.destination_override);
      v_is_external := true;
    elsif v_biz.review_url is not null and length(trim(v_biz.review_url)) > 0 then
      v_next_url := trim(v_biz.review_url);
      v_is_external := true;
    elsif v_biz.place_id is not null and length(trim(v_biz.place_id)) > 0 then
      v_next_url := 'https://search.google.com/local/writereview?placeid=' || trim(v_biz.place_id);
      v_is_external := true;
    else
      v_next_url := '/r/' || v_tag.code || '/thanks?stars=' || p_stars::text;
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
