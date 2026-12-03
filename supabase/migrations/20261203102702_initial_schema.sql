-- ReviewDesk initial Postgres schema + RLS policies (Supabase-ready)
-- Aligned with localhost SQLite demo schema so transitioning to Supabase requires only swapping the repository adapter.

create schema if not exists private;

-- ============================================================================
-- Tables
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('admin', 'client')),
  name text not null,
  email text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  place_id text,
  review_url text,
  use_external_review_url boolean not null default false,
  logo_url text,
  brand_color text not null default '#0f172a',
  low_rating_threshold smallint not null default 2 check (low_rating_threshold between 1 and 5),
  mode text not null default 'rate_first' check (mode in ('rate_first', 'direct')),
  feedback_email text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now()
);

create table if not exists public.client_business (
  client_id uuid not null references public.profiles (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (client_id, business_id)
);

create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses (id) on delete cascade,
  code text not null unique,
  label text not null,
  status text not null default 'active' check (status in ('active', 'paused', 'archived')),
  destination_override text,
  created_at timestamptz not null default now()
);

create table if not exists public.tag_versions (
  id bigint generated always as identity primary key,
  tag_id uuid not null references public.tags (id) on delete cascade,
  destination text not null,
  changed_by uuid references public.profiles (id) on delete set null,
  changed_at timestamptz not null default now()
);

create table if not exists public.scan_events (
  id bigint generated always as identity primary key,
  tag_id uuid not null references public.tags (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  ts timestamptz not null default now(),
  source text not null default 'direct' check (source in ('qr', 'nfc', 'direct')),
  device text,
  os text,
  city text,
  session_id text,
  is_bot boolean not null default false
);

create table if not exists public.ratings (
  id bigint generated always as identity primary key,
  scan_id bigint references public.scan_events (id) on delete set null,
  tag_id uuid not null references public.tags (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  routed_to text not null check (routed_to in ('internal', 'google')),
  ts timestamptz not null default now()
);

create table if not exists public.google_clicks (
  id bigint generated always as identity primary key,
  scan_id bigint references public.scan_events (id) on delete set null,
  tag_id uuid not null references public.tags (id) on delete cascade,
  business_id uuid not null references public.businesses (id) on delete cascade,
  ts timestamptz not null default now()
);

create table if not exists public.private_feedback (
  id bigint generated always as identity primary key,
  business_id uuid not null references public.businesses (id) on delete cascade,
  tag_id uuid references public.tags (id) on delete set null,
  scan_id bigint references public.scan_events (id) on delete set null,
  rating smallint not null check (rating between 1 and 5),
  message text not null,
  contact_name text,
  contact_info text,
  status text not null default 'new' check (status in ('new', 'read', 'resolved')),
  ts timestamptz not null default now()
);

create table if not exists public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity text not null,
  metadata jsonb,
  ts timestamptz not null default now()
);

-- ============================================================================
-- Indexes (FK columns + composite dashboard filters)
-- ============================================================================

create index if not exists client_business_business_id_idx on public.client_business (business_id);
create index if not exists tags_business_id_status_idx on public.tags (business_id, status);
create index if not exists tag_versions_tag_id_changed_at_idx on public.tag_versions (tag_id, changed_at desc);
create index if not exists tag_versions_changed_by_idx on public.tag_versions (changed_by);

create index if not exists scan_events_business_id_ts_idx on public.scan_events (business_id, ts desc);
create index if not exists scan_events_tag_id_ts_idx on public.scan_events (tag_id, ts desc);
create index if not exists scan_events_session_id_idx on public.scan_events (session_id);

create index if not exists ratings_business_id_ts_idx on public.ratings (business_id, ts desc);
create index if not exists ratings_tag_id_ts_idx on public.ratings (tag_id, ts desc);
create index if not exists ratings_scan_id_idx on public.ratings (scan_id);

create index if not exists google_clicks_business_id_ts_idx on public.google_clicks (business_id, ts desc);
create index if not exists google_clicks_tag_id_ts_idx on public.google_clicks (tag_id, ts desc);
create index if not exists google_clicks_scan_id_idx on public.google_clicks (scan_id);

create index if not exists private_feedback_business_status_ts_idx on public.private_feedback (business_id, status, ts desc);
create index if not exists private_feedback_tag_id_idx on public.private_feedback (tag_id);
create index if not exists private_feedback_scan_id_idx on public.private_feedback (scan_id);

create index if not exists audit_log_actor_id_ts_idx on public.audit_log (actor_id, ts desc);
create index if not exists audit_log_ts_idx on public.audit_log (ts desc);

-- ============================================================================
-- Private RLS Helper Functions (unexposed schema)
-- ============================================================================

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

create or replace function private.has_business_access(target_business_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    private.is_admin()
    or exists (
      select 1
      from public.client_business
      where business_id = target_business_id
        and client_id = (select auth.uid())
    );
$$;

revoke execute on all functions in schema private from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.has_business_access(uuid) to authenticated;

-- ============================================================================
-- Row Level Security (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.profiles force row level security;

alter table public.businesses enable row level security;
alter table public.businesses force row level security;

alter table public.client_business enable row level security;
alter table public.client_business force row level security;

alter table public.tags enable row level security;
alter table public.tags force row level security;

alter table public.tag_versions enable row level security;
alter table public.tag_versions force row level security;

alter table public.scan_events enable row level security;
alter table public.scan_events force row level security;

alter table public.ratings enable row level security;
alter table public.ratings force row level security;

alter table public.google_clicks enable row level security;
alter table public.google_clicks force row level security;

alter table public.private_feedback enable row level security;
alter table public.private_feedback force row level security;

alter table public.audit_log enable row level security;
alter table public.audit_log force row level security;

-- profiles
create policy profiles_select_own_or_admin on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));

create policy profiles_admin_insert on public.profiles
  for insert to authenticated
  with check ((select private.is_admin()));

create policy profiles_admin_update on public.profiles
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy profiles_admin_delete on public.profiles
  for delete to authenticated
  using ((select private.is_admin()));

-- businesses
create policy businesses_select_assigned on public.businesses
  for select to authenticated
  using ((select private.has_business_access(id)));

create policy businesses_admin_insert on public.businesses
  for insert to authenticated
  with check ((select private.is_admin()));

create policy businesses_admin_update on public.businesses
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy businesses_admin_delete on public.businesses
  for delete to authenticated
  using ((select private.is_admin()));

-- client_business
create policy client_business_select on public.client_business
  for select to authenticated
  using (client_id = (select auth.uid()) or (select private.is_admin()));

create policy client_business_admin_insert on public.client_business
  for insert to authenticated
  with check ((select private.is_admin()));

create policy client_business_admin_delete on public.client_business
  for delete to authenticated
  using ((select private.is_admin()));

-- tags
create policy tags_select_assigned on public.tags
  for select to authenticated
  using ((select private.has_business_access(business_id)));

create policy tags_admin_insert on public.tags
  for insert to authenticated
  with check ((select private.is_admin()));

create policy tags_admin_update on public.tags
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy tags_admin_delete on public.tags
  for delete to authenticated
  using ((select private.is_admin()));

-- tag_versions
create policy tag_versions_admin_select on public.tag_versions
  for select to authenticated
  using ((select private.is_admin()));

create policy tag_versions_admin_insert on public.tag_versions
  for insert to authenticated
  with check ((select private.is_admin()));

-- scan_events (public inserts happen through Next.js server routes using service_role)
create policy scan_events_select_assigned on public.scan_events
  for select to authenticated
  using ((select private.has_business_access(business_id)));

-- ratings
create policy ratings_select_assigned on public.ratings
  for select to authenticated
  using ((select private.has_business_access(business_id)));

-- google_clicks
create policy google_clicks_select_assigned on public.google_clicks
  for select to authenticated
  using ((select private.has_business_access(business_id)));

-- private_feedback
create policy private_feedback_select_assigned on public.private_feedback
  for select to authenticated
  using ((select private.has_business_access(business_id)));

create policy private_feedback_update_status_assigned on public.private_feedback
  for update to authenticated
  using ((select private.has_business_access(business_id)))
  with check ((select private.has_business_access(business_id)));

-- audit_log
create policy audit_log_admin_select on public.audit_log
  for select to authenticated
  using ((select private.is_admin()));

create policy audit_log_admin_insert on public.audit_log
  for insert to authenticated
  with check ((select private.is_admin()));
