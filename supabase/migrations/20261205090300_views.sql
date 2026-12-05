-- Roomi: read models used by the app.
-- Both views are security_invoker so RLS on the underlying tables still applies.

create or replace view public.public_profiles
with (security_invoker = true)
as
select
  p.id,
  p.full_name,
  p.avatar_url,
  p.role
from app.profile_public p;

comment on view public.public_profiles is 'Safe public subset of profiles. Phone and college details are never exposed.';

revoke all on public.public_profiles from public;
revoke all on public.public_profiles from anon, authenticated;
grant select on public.public_profiles to anon, authenticated;

create or replace view public.listings_with_stats
with (security_invoker = true)
as
select
  l.*,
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
