-- Client invite pre-linking + hardcoded client role trigger on auth.users signup.
create table if not exists public.client_invites (
  email text not null,
  business_id uuid not null references public.businesses (id) on delete cascade,
  consumed_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (email, business_id)
);

create index if not exists client_invites_business_id_idx on public.client_invites (business_id);

alter table public.client_invites enable row level security;
alter table public.client_invites force row level security;

grant select, insert, update, delete on public.client_invites to authenticated;

create policy client_invites_admin_select on public.client_invites
  for select to authenticated
  using ((select private.is_admin()));

create policy client_invites_admin_insert on public.client_invites
  for insert to authenticated
  with check ((select private.is_admin()));

create policy client_invites_admin_update on public.client_invites
  for update to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

create policy client_invites_admin_delete on public.client_invites
  for delete to authenticated
  using ((select private.is_admin()));

-- Security-hardened signup trigger: ALWAYS assigns role = 'client', never reads user_metadata.role
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_name text;
begin
  v_email := lower(trim(coalesce(new.email, '')));
  v_name := left(
    trim(
      coalesce(
        nullif(new.raw_user_meta_data->>'full_name', ''),
        nullif(new.raw_user_meta_data->>'name', ''),
        nullif(split_part(v_email, '@', 1), ''),
        'Client User'
      )
    ),
    120
  );

  insert into public.profiles (id, role, name, email)
  values (new.id, 'client', v_name, v_email)
  on conflict (id) do nothing;

  if v_email <> '' then
    insert into public.client_business (client_id, business_id)
    select new.id, ci.business_id
    from public.client_invites ci
    where lower(ci.email) = v_email
      and ci.consumed_at is null
    on conflict do nothing;

    update public.client_invites
    set consumed_at = now()
    where lower(email) = v_email
      and consumed_at is null;
  end if;

  return new;
end;
$$;

create or replace trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();
