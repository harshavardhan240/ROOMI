-- Roomi: auth onboarding fields and the service-role-only role request RPC.
-- Re-runnable: safe to apply more than once.

-- Owner business/property basics collected during onboarding -----------------
alter table public.profiles add column if not exists business_name text;
alter table public.profiles add column if not exists property_area text;
alter table public.profiles add column if not exists property_count integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_business_name_length'
  ) then
    alter table public.profiles
      add constraint profiles_business_name_length
      check (business_name is null or char_length(business_name) between 2 and 160);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'profiles_property_area_length'
  ) then
    alter table public.profiles
      add constraint profiles_property_area_length
      check (property_area is null or char_length(property_area) between 2 and 120);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'profiles_property_count_range'
  ) then
    alter table public.profiles
      add constraint profiles_property_count_range
      check (property_count is null or property_count between 1 and 500);
  end if;
end
$$;

comment on column public.profiles.business_name is
  'Owner business or PG name collected during owner onboarding.';
comment on column public.profiles.property_area is
  'Neighbourhood where an owner manages property near campus.';
comment on column public.profiles.property_count is
  'Approximate number of rooms or properties an owner manages.';

-- Every signup starts as a student through handle_new_user(); this RPC is the
-- only path that applies a signup role request. It is executable by the service
-- role alone, accepts only student/owner, and only upgrades profiles created in
-- the last 30 minutes. Admin can never be requested or assigned here.
create or replace function public.apply_signup_role_request(
  p_user_id uuid,
  p_requested_role public.user_role
)
returns public.user_role
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_current public.user_role;
  v_created_at timestamptz;
begin
  if p_requested_role is null or p_requested_role not in ('student', 'owner') then
    raise exception 'Only student or owner can be requested at signup.' using errcode = '22023';
  end if;

  select role, created_at
    into v_current, v_created_at
  from public.profiles
  where id = p_user_id
  for update;

  if not found then
    raise exception 'Profile not found.' using errcode = 'P0002';
  end if;

  if p_requested_role = 'owner'
    and v_current = 'student'
    and v_created_at > now() - interval '30 minutes'
  then
    update public.profiles
      set role = 'owner'
    where id = p_user_id;
    return 'owner';
  end if;

  return v_current;
end;
$$;

comment on function public.apply_signup_role_request(uuid, public.user_role)
  is 'Service-role only. Applies a new signup owner request; never grants admin or changes established roles.';

revoke all on function public.apply_signup_role_request(uuid, public.user_role) from public;
revoke all on function public.apply_signup_role_request(uuid, public.user_role) from anon, authenticated;
grant execute on function public.apply_signup_role_request(uuid, public.user_role) to service_role;
