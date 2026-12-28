-- Roomi: dashboard helper RPCs.
-- Additive and re-runnable. Apply after 20261222140000_role_dashboards.

-- Students record a view for "Recently viewed" without direct event inserts.
create or replace function public.log_listing_view(p_listing_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_role public.user_role;
begin
  if v_uid is null then
    raise exception 'Sign in to view rooms.' using errcode = '42501';
  end if;

  select role into v_role
  from public.profiles
  where id = v_uid;

  if not found or v_role <> 'student' then
    raise exception 'Only students can log listing views.' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.listings l
    where l.id = p_listing_id
      and l.status = 'approved'
  ) then
    raise exception 'Listing not found.' using errcode = 'P0002';
  end if;

  -- Collapse rapid re-opens into one history entry in a ten-minute window.
  if exists (
    select 1 from public.listing_events e
    where e.listing_id = p_listing_id
      and e.user_id = v_uid
      and e.event_type = 'view'
      and e.created_at > now() - interval '10 minutes'
  ) then
    return;
  end if;

  insert into public.listing_events (listing_id, user_id, event_type)
  values (p_listing_id, v_uid, 'view');
end;
$$;

comment on function public.log_listing_view(uuid)
  is 'Student-only RPC that records one recently-viewed entry per listing per 10 minutes.';

revoke all on function public.log_listing_view(uuid) from public;
revoke all on function public.log_listing_view(uuid) from anon;
grant execute on function public.log_listing_view(uuid) to authenticated, service_role;
