-- Roomi: row-level security, API grants and column-level restrictions.
-- RLS is enabled on every table. The service role bypasses RLS for trusted
-- server-side work; every end-user path is covered by an explicit policy.

-- Colleges -------------------------------------------------------------------
alter table public.colleges enable row level security;

create policy "colleges_public_read"
  on public.colleges for select to anon, authenticated
  using (is_active = true);

create policy "colleges_admin_all"
  on public.colleges for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Profiles -------------------------------------------------------------------
alter table public.profiles enable row level security;

create policy "profiles_select_own"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "profiles_update_own"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Listings -------------------------------------------------------------------
alter table public.listings enable row level security;

create policy "listings_public_read_approved"
  on public.listings for select to anon, authenticated
  using (status = 'approved');

create policy "listings_owner_read"
  on public.listings for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "listings_owner_insert"
  on public.listings for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and status in ('draft', 'pending')
    and is_verified = false
    and is_featured = false
    and featured_until is null
    and view_count = 0
    and is_demo = false
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('owner', 'admin')
    )
  );

create policy "listings_owner_update"
  on public.listings for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

create policy "listings_owner_delete"
  on public.listings for delete to authenticated
  using (
    owner_id = (select auth.uid())
    and status in ('draft', 'pending')
  );

create policy "listings_admin_all"
  on public.listings for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Listing photos -------------------------------------------------------------
alter table public.listing_photos enable row level security;

create policy "listing_photos_public_read"
  on public.listing_photos for select to anon, authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.status = 'approved'
    )
  );

create policy "listing_photos_owner_read"
  on public.listing_photos for select to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.owner_id = (select auth.uid())
    )
  );

create policy "listing_photos_owner_insert"
  on public.listing_photos for insert to authenticated
  with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.owner_id = (select auth.uid())
    )
  );

create policy "listing_photos_owner_update"
  on public.listing_photos for update to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.owner_id = (select auth.uid())
    )
  );

create policy "listing_photos_owner_delete"
  on public.listing_photos for delete to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.owner_id = (select auth.uid())
    )
  );

create policy "listing_photos_admin_all"
  on public.listing_photos for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Saved listings -------------------------------------------------------------
alter table public.saved_listings enable row level security;

create policy "saved_listings_owner_read"
  on public.saved_listings for select to authenticated
  using (user_id = (select auth.uid()));

create policy "saved_listings_owner_insert"
  on public.saved_listings for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.listings l
      where l.id = listing_id
        and (l.status = 'approved' or l.owner_id = (select auth.uid()))
    )
  );

create policy "saved_listings_owner_delete"
  on public.saved_listings for delete to authenticated
  using (user_id = (select auth.uid()));

-- Reviews --------------------------------------------------------------------
alter table public.reviews enable row level security;

create policy "reviews_public_read"
  on public.reviews for select to anon, authenticated
  using (
    is_flagged = false
    and exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.status = 'approved'
    )
  );

create policy "reviews_reviewer_read"
  on public.reviews for select to authenticated
  using (reviewer_id = (select auth.uid()));

create policy "reviews_listing_owner_read"
  on public.reviews for select to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.owner_id = (select auth.uid())
    )
  );

create policy "reviews_reviewer_insert"
  on public.reviews for insert to authenticated
  with check (
    reviewer_id = (select auth.uid())
    and exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.status = 'approved'
        and l.owner_id <> (select auth.uid())
    )
  );

create policy "reviews_reviewer_update"
  on public.reviews for update to authenticated
  using (reviewer_id = (select auth.uid()))
  with check (reviewer_id = (select auth.uid()));

create policy "reviews_listing_owner_update"
  on public.reviews for update to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.owner_id = (select auth.uid())
    )
  );

create policy "reviews_admin_all"
  on public.reviews for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Conversations --------------------------------------------------------------
alter table public.conversations enable row level security;

create policy "conversations_participant_read"
  on public.conversations for select to authenticated
  using (
    student_id = (select auth.uid())
    or owner_id = (select auth.uid())
  );

create policy "conversations_student_insert"
  on public.conversations for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and owner_id <> (select auth.uid())
    and exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.status = 'approved'
        and l.owner_id = public.conversations.owner_id
    )
  );

create policy "conversations_admin_read"
  on public.conversations for select to authenticated
  using (public.is_admin());

-- Messages -------------------------------------------------------------------
alter table public.messages enable row level security;

create policy "messages_participant_read"
  on public.messages for select to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (
          c.student_id = (select auth.uid())
          or c.owner_id = (select auth.uid())
        )
    )
  );

create policy "messages_participant_insert"
  on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (
          c.student_id = (select auth.uid())
          or c.owner_id = (select auth.uid())
        )
    )
  );

create policy "messages_recipient_update"
  on public.messages for update to authenticated
  using (
    sender_id <> (select auth.uid())
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (
          c.student_id = (select auth.uid())
          or c.owner_id = (select auth.uid())
        )
    )
  )
  with check (
    sender_id <> (select auth.uid())
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_id
        and (
          c.student_id = (select auth.uid())
          or c.owner_id = (select auth.uid())
        )
    )
  );

create policy "messages_admin_read"
  on public.messages for select to authenticated
  using (public.is_admin());

-- Notifications --------------------------------------------------------------
alter table public.notifications enable row level security;

create policy "notifications_owner_read"
  on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));

create policy "notifications_owner_update"
  on public.notifications for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Roommate posts -------------------------------------------------------------
alter table public.roommate_posts enable row level security;

create policy "roommate_posts_public_read"
  on public.roommate_posts for select to anon, authenticated
  using (is_active = true);

create policy "roommate_posts_owner_read"
  on public.roommate_posts for select to authenticated
  using (user_id = (select auth.uid()));

create policy "roommate_posts_owner_insert"
  on public.roommate_posts for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "roommate_posts_owner_update"
  on public.roommate_posts for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "roommate_posts_owner_delete"
  on public.roommate_posts for delete to authenticated
  using (user_id = (select auth.uid()));

create policy "roommate_posts_admin_all"
  on public.roommate_posts for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Reports --------------------------------------------------------------------
alter table public.reports enable row level security;

create policy "reports_owner_insert"
  on public.reports for insert to authenticated
  with check (
    reported_by = (select auth.uid())
    and exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.status = 'approved'
    )
  );

create policy "reports_owner_read"
  on public.reports for select to authenticated
  using (reported_by = (select auth.uid()));

create policy "reports_admin_all"
  on public.reports for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Payments -------------------------------------------------------------------
alter table public.payments enable row level security;

create policy "payments_owner_read"
  on public.payments for select to authenticated
  using (owner_id = (select auth.uid()));

create policy "payments_admin_read"
  on public.payments for select to authenticated
  using (public.is_admin());

-- Listing events -------------------------------------------------------------
alter table public.listing_events enable row level security;

create policy "listing_events_owner_read"
  on public.listing_events for select to authenticated
  using (
    exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.owner_id = (select auth.uid())
    )
  );

create policy "listing_events_admin_read"
  on public.listing_events for select to authenticated
  using (public.is_admin());

-- Move-in confirmations ------------------------------------------------------
alter table public.move_in_confirmations enable row level security;

create policy "move_in_participant_read"
  on public.move_in_confirmations for select to authenticated
  using (
    student_id = (select auth.uid())
    or owner_id = (select auth.uid())
  );

create policy "move_in_student_insert"
  on public.move_in_confirmations for insert to authenticated
  with check (
    student_id = (select auth.uid())
    and exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.owner_id = public.move_in_confirmations.owner_id
        and l.status = 'approved'
    )
  );

create policy "move_in_participant_update"
  on public.move_in_confirmations for update to authenticated
  using (
    student_id = (select auth.uid())
    or owner_id = (select auth.uid())
  )
  with check (
    student_id = (select auth.uid())
    or owner_id = (select auth.uid())
  );

create policy "move_in_admin_all"
  on public.move_in_confirmations for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Admin audit log ------------------------------------------------------------
alter table public.admin_audit_log enable row level security;

create policy "admin_audit_log_admin_read"
  on public.admin_audit_log for select to authenticated
  using (public.is_admin());

-- Public profile projection --------------------------------------------------
alter table app.profile_public enable row level security;

create policy "profile_public_read"
  on app.profile_public for select to anon, authenticated
  using (true);

grant usage on schema app to anon, authenticated;
grant select on app.profile_public to anon, authenticated;

-- API privileges -------------------------------------------------------------
-- Colleges are read-only to clients; admins manage them through the server.
revoke all on public.colleges from anon, authenticated;
grant select on public.colleges to anon, authenticated;

-- Profiles: users can read their own row and update only non-privileged columns.
-- The guard trigger additionally blocks role changes.
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to anon, authenticated;
grant update (full_name, avatar_url, phone, college_id, college_year, branch)
  on public.profiles to authenticated;

-- Listings: owners manage their rows; RLS and triggers restrict what can change.
revoke all on public.listings from anon, authenticated;
grant select on public.listings to anon, authenticated;
grant insert, update, delete on public.listings to authenticated;

revoke all on public.listing_photos from anon, authenticated;
grant select on public.listing_photos to anon, authenticated;
grant insert, update, delete on public.listing_photos to authenticated;

revoke all on public.saved_listings from anon, authenticated;
grant select, insert, delete on public.saved_listings to authenticated;

revoke all on public.reviews from anon, authenticated;
grant select on public.reviews to anon, authenticated;
grant insert on public.reviews to authenticated;
grant update (rating, comment, owner_reply) on public.reviews to authenticated;

revoke all on public.conversations from anon, authenticated;
grant select, insert on public.conversations to authenticated;

revoke all on public.messages from anon, authenticated;
grant select, insert on public.messages to authenticated;
grant update (is_read) on public.messages to authenticated;

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (is_read) on public.notifications to authenticated;

revoke all on public.roommate_posts from anon, authenticated;
grant select on public.roommate_posts to anon, authenticated;
grant insert, update, delete on public.roommate_posts to authenticated;

revoke all on public.reports from anon, authenticated;
grant select, insert on public.reports to authenticated;

revoke all on public.payments from anon, authenticated;
grant select on public.payments to authenticated;

revoke all on public.listing_events from anon, authenticated;
grant select on public.listing_events to authenticated;

revoke all on public.move_in_confirmations from anon, authenticated;
grant select, insert, update on public.move_in_confirmations to authenticated;

revoke all on public.admin_audit_log from anon, authenticated;
grant select on public.admin_audit_log to authenticated;

-- Explicit view grants (views are created security_invoker).
grant select on public.public_profiles to anon, authenticated;
grant select on public.listings_with_stats to anon, authenticated;
