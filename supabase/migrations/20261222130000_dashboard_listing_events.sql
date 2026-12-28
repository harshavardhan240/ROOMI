-- Roomi: students can see their own listing activity (recently viewed rooms).
-- Owners keep reading events for their listings via listing_events_owner_read;
-- this policy only exposes a user's own view/save/contact rows.

drop policy if exists "listing_events_user_read_own" on public.listing_events;
create policy "listing_events_user_read_own"
  on public.listing_events for select to authenticated
  using (user_id = (select auth.uid()));
