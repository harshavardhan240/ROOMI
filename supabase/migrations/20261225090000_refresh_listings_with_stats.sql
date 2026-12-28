-- Roomi: refresh the `listings_with_stats` read model.
--
-- `listings` gained total_beds, vacant_beds, filled_via_platform and
-- surroundings in 20261222140000_role_dashboards.sql. Because the original
-- view used `l.*`, those columns never appeared in the view. Recreate it with
-- every current listing column so list pages can filter on vacancy.

drop view if exists public.listings_with_stats;

create view public.listings_with_stats
with (security_invoker = true)
as
select
  l.id,
  l.owner_id,
  l.college_id,
  l.title,
  l.description,
  l.type,
  l.gender,
  l.address,
  l.area,
  l.maps_link,
  l.latitude,
  l.longitude,
  l.distance_km,
  l.monthly_rent,
  l.deposit,
  l.occupancy,
  l.wifi,
  l.food,
  l.ac,
  l.laundry,
  l.parking,
  l.hot_water,
  l.cctv,
  l.power_backup,
  l.house_rules,
  l.status,
  l.rejection_reason,
  l.is_available,
  l.is_verified,
  l.is_featured,
  l.featured_until,
  l.view_count,
  l.is_demo,
  l.created_at,
  l.updated_at,
  l.total_beds,
  l.vacant_beds,
  l.filled_via_platform,
  l.surroundings,
  photo.path as first_photo_path,
  rating.average_rating,
  coalesce(rating.review_count, 0)::integer as review_count
from public.listings l
left join lateral (
  select lp.path
  from public.listing_photos lp
  where lp.listing_id = l.id
  order by lp.display_order asc, lp.created_at asc
  limit 1
) photo on true
left join lateral (
  select
    round(avg(r.rating)::numeric, 2) as average_rating,
    count(*)::integer as review_count
  from public.reviews r
  where r.listing_id = l.id
    and r.is_flagged = false
) rating on true
where l.status = 'approved';

comment on view public.listings_with_stats is 'Approved listings with cover photo and rating aggregates. The single source for list pages to avoid N+1 queries.';

revoke all on public.listings_with_stats from public;
revoke all on public.listings_with_stats from anon, authenticated;
grant select on public.listings_with_stats to anon, authenticated;
