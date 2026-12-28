-- Roomi: saved-search match notifications.
-- Additive and re-runnable. Apply after 20261222150000_dashboard_helpers.

create or replace function public.notify_saved_search_matches()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.status <> 'approved' or new.is_available is not true then
    return new;
  end if;

  if tg_op = 'UPDATE' and old.status = 'approved' and old.is_available is true then
    return new;
  end if;

  insert into public.notifications (user_id, type, title, body, link)
  select
    ss.user_id,
    'saved_search_match'::public.notification_type,
    'New room matches ' || ss.name,
    new.title || ' in ' || new.area || ' matches your saved search.',
    '/listings/' || new.id
  from public.saved_searches ss
  join public.profiles p on p.id = ss.user_id
  where ss.is_active = true
    and ss.user_id <> new.owner_id
    and p.role = 'student'
    and coalesce((p.notification_preferences ->> 'matches')::boolean, true)
    and (
      ss.area is null
      or trim(ss.area) = ''
      or new.area ilike '%' || trim(ss.area) || '%'
      or new.address ilike '%' || trim(ss.area) || '%'
    )
    and (ss.min_rent is null or new.monthly_rent >= ss.min_rent)
    and (ss.max_rent is null or new.monthly_rent <= ss.max_rent)
    and (ss.gender is null or new.gender::text = ss.gender or new.gender = 'Mixed')
    and (
      cardinality(ss.amenities) = 0
      or (
        (not ('wifi' = any(ss.amenities)) or new.wifi)
        and (not ('food' = any(ss.amenities)) or new.food)
        and (not ('ac' = any(ss.amenities)) or new.ac)
        and (not ('laundry' = any(ss.amenities)) or new.laundry)
        and (not ('parking' = any(ss.amenities)) or new.parking)
        and (not ('hot_water' = any(ss.amenities)) or new.hot_water)
        and (not ('cctv' = any(ss.amenities)) or new.cctv)
        and (not ('power_backup' = any(ss.amenities)) or new.power_backup)
      )
    )
    and not exists (
      select 1
      from public.notifications n
      where n.user_id = ss.user_id
        and n.type = 'saved_search_match'
        and n.link = '/listings/' || new.id
    );

  return new;
end;
$$;

comment on function public.notify_saved_search_matches()
  is 'Creates one saved_search_match notification per student saved search when an available approved listing matches.';

revoke all on function public.notify_saved_search_matches() from public;
revoke all on function public.notify_saved_search_matches() from anon, authenticated;

drop trigger if exists trg_listings_30_saved_search_matches on public.listings;
create trigger trg_listings_30_saved_search_matches
  after insert or update of status, is_available on public.listings
  for each row execute function public.notify_saved_search_matches();
