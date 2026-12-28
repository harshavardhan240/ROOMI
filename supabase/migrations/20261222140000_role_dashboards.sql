-- Roomi: role-specific dashboards (student + owner + admin) data model.
-- Additive and re-runnable. Apply after 20261222130000_dashboard_listing_events.

-- Listings: beds/vacancy tracking, lead attribution and surroundings tags ----
alter table public.listings add column if not exists total_beds integer not null default 1;
alter table public.listings add column if not exists vacant_beds integer not null default 1;
alter table public.listings add column if not exists filled_via_platform boolean not null default false;
alter table public.listings add column if not exists surroundings text[] not null default '{}';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'listings_total_beds_range') then
    alter table public.listings
      add constraint listings_total_beds_range check (total_beds between 1 and 200);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listings_vacant_beds_range') then
    alter table public.listings
      add constraint listings_vacant_beds_range
      check (vacant_beds >= 0 and vacant_beds <= total_beds);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'listings_surroundings_limit') then
    alter table public.listings
      add constraint listings_surroundings_limit check (cardinality(surroundings) <= 8);
  end if;
end
$$;

-- Keep existing rows internally consistent.
update public.listings
  set vacant_beds = total_beds
where vacant_beds > total_beds;

-- Editing capacity or surroundings on a live listing returns it to review.
create or replace function public.set_listing_pending_on_edit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if current_setting('roomi.internal_listing_update', true) = 'on' then
    return new;
  end if;

  if old.status = 'approved' and (
    new.title is distinct from old.title
    or new.description is distinct from old.description
    or new.type is distinct from old.type
    or new.gender is distinct from old.gender
    or new.college_id is distinct from old.college_id
    or new.address is distinct from old.address
    or new.area is distinct from old.area
    or new.maps_link is distinct from old.maps_link
    or new.latitude is distinct from old.latitude
    or new.longitude is distinct from old.longitude
    or new.monthly_rent is distinct from old.monthly_rent
    or new.deposit is distinct from old.deposit
    or new.occupancy is distinct from old.occupancy
    or new.wifi is distinct from old.wifi
    or new.food is distinct from old.food
    or new.ac is distinct from old.ac
    or new.laundry is distinct from old.laundry
    or new.parking is distinct from old.parking
    or new.hot_water is distinct from old.hot_water
    or new.cctv is distinct from old.cctv
    or new.power_backup is distinct from old.power_backup
    or new.house_rules is distinct from old.house_rules
    or new.total_beds is distinct from old.total_beds
    or new.surroundings is distinct from old.surroundings
  ) then
    new.status := 'pending';
    new.rejection_reason := null;
  end if;

  return new;
end;
$$;

-- Owners resubmitting a rejected listing may clear the stale rejection reason.
create or replace function public.guard_listing_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  if public.is_admin() then
    return new;
  end if;

  if current_setting('roomi.internal_listing_update', true) = 'on' then
    return new;
  end if;

  new.owner_id := old.owner_id;
  new.is_verified := old.is_verified;
  new.is_featured := old.is_featured;
  new.featured_until := old.featured_until;
  new.view_count := old.view_count;
  new.is_demo := old.is_demo;
  new.created_at := old.created_at;

  if old.status = 'rejected'
    and new.status = 'pending'
    and new.rejection_reason is null
  then
    null; -- resubmission clears the previous rejection reason
  else
    new.rejection_reason := old.rejection_reason;
  end if;

  if old.status = 'hidden' then
    new.status := 'hidden';
  end if;

  if new.status = 'approved' and old.status <> 'approved' then
    raise exception 'Only administrators can approve listings.' using errcode = '42501';
  end if;

  if new.status not in ('draft', 'pending', 'approved') then
    raise exception 'Owners can only save drafts or submit listings for review.' using errcode = '22023';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_listing_update() from public;
revoke all on function public.guard_listing_update() from anon, authenticated;

-- Saved listings: remember the price students saved at so changes are flagged.
alter table public.saved_listings add column if not exists price_at_save integer;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'saved_listings_price_at_save_positive') then
    alter table public.saved_listings
      add constraint saved_listings_price_at_save_positive
      check (price_at_save is null or price_at_save > 0);
  end if;
end
$$;

create or replace function public.set_saved_listing_price()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  select l.monthly_rent
    into new.price_at_save
  from public.listings l
  where l.id = new.listing_id;

  return new;
end;
$$;

drop trigger if exists trg_saved_listings_05_price on public.saved_listings;
create trigger trg_saved_listings_05_price
  before insert on public.saved_listings
  for each row execute function public.set_saved_listing_price();

update public.saved_listings s
  set price_at_save = l.monthly_rent
from public.listings l
where l.id = s.listing_id
  and s.price_at_save is null;

revoke all on function public.set_saved_listing_price() from public;
revoke all on function public.set_saved_listing_price() from anon, authenticated;

-- Profiles: notification preferences and owner verification status ----------
alter table public.profiles add column if not exists notification_preferences jsonb
  not null default '{"matches": true, "enquiries": true, "updates": true}'::jsonb;
alter table public.profiles add column if not exists id_verification_status text
  not null default 'not_submitted';
alter table public.profiles add column if not exists verification_requested_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_notification_preferences_object') then
    alter table public.profiles
      add constraint profiles_notification_preferences_object
      check (jsonb_typeof(notification_preferences) = 'object');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_verification_status_check') then
    alter table public.profiles
      add constraint profiles_verification_status_check
      check (id_verification_status in ('not_submitted', 'pending', 'verified', 'rejected'));
  end if;
end
$$;

comment on column public.profiles.notification_preferences is
  'Student/owner notification toggles. Matches, enquiries and account updates.';
comment on column public.profiles.id_verification_status is
  'Owner ID verification status. Clients can read it but only server code can change it.';

grant update (notification_preferences) on public.profiles to authenticated;

-- Enquiries: owner-facing lead log (student first name + year only) ---------
create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  source text not null default 'message' check (source in ('call', 'whatsapp', 'message')),
  status text not null default 'new' check (
    status in ('new', 'contacted', 'visited', 'filled', 'not_interested')
  ),
  student_first_name text not null default 'Student',
  student_year text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (listing_id, student_id)
);

-- Keep this re-runnable if an earlier draft of the table already exists.
alter table public.enquiries add column if not exists student_first_name text not null default 'Student';
alter table public.enquiries add column if not exists student_year text;

comment on table public.enquiries is 'One lead per student per listing. Written by the server from logged contact actions; owners read only enquiries where owner_id = auth.uid().';
comment on column public.enquiries.status is 'Owners move leads new -> contacted -> visited -> filled. Students can only mark not_interested.';
comment on column public.enquiries.student_first_name is 'Snapshot of the student first name so owners never read private profiles.';
comment on column public.enquiries.student_year is 'Snapshot of the student college year so owners never read private profiles.';

create index if not exists enquiries_owner_idx on public.enquiries (owner_id, created_at desc);
create index if not exists enquiries_student_idx on public.enquiries (student_id, created_at desc);
create index if not exists enquiries_listing_idx on public.enquiries (listing_id);

create or replace function public.guard_enquiry_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  -- Trusted server RPCs (contact logging) refresh source before/alongside status.
  if current_setting('roomi.internal_enquiry_update', true) = 'on' then
    return new;
  end if;

  if new.id is distinct from old.id
    or new.listing_id is distinct from old.listing_id
    or new.student_id is distinct from old.student_id
    or new.owner_id is distinct from old.owner_id
    or new.source is distinct from old.source
    or new.student_first_name is distinct from old.student_first_name
    or new.student_year is distinct from old.student_year
    or new.created_at is distinct from old.created_at
  then
    raise exception 'Enquiry identity fields cannot be changed.' using errcode = '42501';
  end if;

  if auth.uid() = old.owner_id then
    if new.status not in ('new', 'contacted', 'visited', 'filled') then
      raise exception 'Owners can mark enquiries new, contacted, visited or filled.' using errcode = '22023';
    end if;
  elsif auth.uid() = old.student_id then
    if new.status is distinct from old.status and new.status <> 'not_interested' then
      raise exception 'Students can only mark an enquiry as not interested.' using errcode = '22023';
    end if;
  else
    raise exception 'Only the owner or student on this enquiry can update it.' using errcode = '42501';
  end if;

  return new;
end;
$$;

revoke all on function public.guard_enquiry_update() from public;
revoke all on function public.guard_enquiry_update() from anon, authenticated;

drop trigger if exists trg_enquiries_10_guard on public.enquiries;
create trigger trg_enquiries_10_guard
  before update on public.enquiries
  for each row execute function public.guard_enquiry_update();

drop trigger if exists trg_enquiries_20_updated_at on public.enquiries;
create trigger trg_enquiries_20_updated_at
  before update on public.enquiries
  for each row execute function public.set_updated_at();

alter table public.enquiries enable row level security;

drop policy if exists "enquiries_participant_read" on public.enquiries;
create policy "enquiries_participant_read"
  on public.enquiries for select to authenticated
  using (
    student_id = (select auth.uid())
    or owner_id = (select auth.uid())
  );

drop policy if exists "enquiries_participant_update" on public.enquiries;
create policy "enquiries_participant_update"
  on public.enquiries for update to authenticated
  using (
    student_id = (select auth.uid())
    or owner_id = (select auth.uid())
  )
  with check (
    student_id = (select auth.uid())
    or owner_id = (select auth.uid())
  );

revoke all on public.enquiries from anon, authenticated;
grant select, update on public.enquiries to authenticated;

-- Saved searches (student alerts) -------------------------------------------
create table if not exists public.saved_searches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  area text check (area is null or char_length(area) between 2 and 80),
  min_rent integer check (min_rent is null or min_rent >= 500),
  max_rent integer check (max_rent is null or max_rent <= 300000),
  gender text check (gender is null or gender in ('Boys', 'Girls', 'Mixed')),
  amenities text[] not null default '{}' check (cardinality(amenities) <= 8),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint saved_searches_rent_range check (
    min_rent is null or max_rent is null or min_rent <= max_rent
  )
);

comment on table public.saved_searches is 'Student search alerts. Each student can only read and manage their own rows.';

create index if not exists saved_searches_user_idx on public.saved_searches (user_id, created_at desc);

drop trigger if exists trg_saved_searches_10_updated_at on public.saved_searches;
create trigger trg_saved_searches_10_updated_at
  before update on public.saved_searches
  for each row execute function public.set_updated_at();

alter table public.saved_searches enable row level security;

drop policy if exists "saved_searches_student_read" on public.saved_searches;
create policy "saved_searches_student_read"
  on public.saved_searches for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "saved_searches_student_insert" on public.saved_searches;
create policy "saved_searches_student_insert"
  on public.saved_searches for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'student'
    )
  );

drop policy if exists "saved_searches_student_update" on public.saved_searches;
create policy "saved_searches_student_update"
  on public.saved_searches for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "saved_searches_student_delete" on public.saved_searches;
create policy "saved_searches_student_delete"
  on public.saved_searches for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.saved_searches from anon, authenticated;
grant select, insert, update, delete on public.saved_searches to authenticated;

-- Support requests (owner verification visits / listing help) ---------------
create table if not exists public.support_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid references public.listings (id) on delete set null,
  topic text not null check (topic in ('listing', 'verification', 'payments', 'other')),
  message text not null check (char_length(message) between 10 and 2000),
  status text not null default 'open' check (status in ('open', 'resolved')),
  created_at timestamptz not null default now()
);

comment on table public.support_requests is 'Owner requests to the Roomi team (verification visits, listing help).';

create index if not exists support_requests_user_idx on public.support_requests (user_id, created_at desc);
create index if not exists support_requests_open_idx on public.support_requests (created_at desc) where status = 'open';

alter table public.support_requests enable row level security;

drop policy if exists "support_requests_owner_read" on public.support_requests;
create policy "support_requests_owner_read"
  on public.support_requests for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "support_requests_owner_insert" on public.support_requests;
create policy "support_requests_owner_insert"
  on public.support_requests for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('owner', 'admin')
    )
    and (
      listing_id is null
      or exists (
        select 1 from public.listings l
        where l.id = listing_id
          and l.owner_id = (select auth.uid())
      )
    )
  );

drop policy if exists "support_requests_admin_all" on public.support_requests;
create policy "support_requests_admin_all"
  on public.support_requests for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke all on public.support_requests from anon, authenticated;
grant select, insert on public.support_requests to authenticated;
grant update (status) on public.support_requests to authenticated;

-- Reviews: reviewer can delete their review; creating one requires contact ---
drop policy if exists "reviews_reviewer_delete" on public.reviews;
create policy "reviews_reviewer_delete"
  on public.reviews for delete to authenticated
  using (reviewer_id = (select auth.uid()));

grant delete on public.reviews to authenticated;

drop policy if exists "reviews_reviewer_insert" on public.reviews;
create policy "reviews_reviewer_insert"
  on public.reviews for insert to authenticated
  with check (
    reviewer_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'student'
    )
    and exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.status = 'approved'
        and l.owner_id <> (select auth.uid())
    )
    and (
      exists (
        select 1 from public.enquiries e
        where e.listing_id = reviews.listing_id
          and e.student_id = (select auth.uid())
      )
      or exists (
        select 1 from public.move_in_confirmations m
        where m.listing_id = reviews.listing_id
          and m.student_id = (select auth.uid())
      )
    )
  );

-- Listing events: students can clear their own recently viewed history ------
create index if not exists listing_events_user_idx
  on public.listing_events (user_id, created_at desc)
  where user_id is not null;

drop policy if exists "listing_events_user_delete_own_views" on public.listing_events;
create policy "listing_events_user_delete_own_views"
  on public.listing_events for delete to authenticated
  using (
    user_id = (select auth.uid())
    and event_type = 'view'
  );

grant delete on public.listing_events to authenticated;

-- Reports: also support reporting an abusive review -------------------------
alter table public.reports add column if not exists review_id uuid
  references public.reviews (id) on delete cascade;

create index if not exists reports_review_id_idx
  on public.reports (review_id)
  where review_id is not null;

alter table public.reports drop constraint if exists reports_listing_id_reported_by_key;
create unique index if not exists reports_listing_reporter_unique
  on public.reports (listing_id, reported_by)
  where review_id is null;
create unique index if not exists reports_review_reporter_unique
  on public.reports (review_id, reported_by)
  where review_id is not null;

create or replace function public.hide_listing_after_reports()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  pending_reports integer;
begin
  select count(*)
    into pending_reports
  from public.reports
  where listing_id = new.listing_id
    and status = 'pending'
    and review_id is null;

  if pending_reports >= 3 then
    perform set_config('roomi.internal_listing_update', 'on', true);
    update public.listings
      set status = 'hidden'
    where id = new.listing_id
      and status <> 'hidden';
  end if;

  return new;
end;
$$;

revoke all on function public.hide_listing_after_reports() from public;
revoke all on function public.hide_listing_after_reports() from anon, authenticated;

drop policy if exists "reports_owner_insert" on public.reports;
create policy "reports_owner_insert"
  on public.reports for insert to authenticated
  with check (
    reported_by = (select auth.uid())
    and exists (
      select 1 from public.listings l
      where l.id = listing_id
        and (l.status = 'approved' or l.owner_id = (select auth.uid()))
    )
    and (
      review_id is null
      or exists (
        select 1
        from public.reviews r
        join public.listings l on l.id = r.listing_id
        where r.id = review_id
          and r.listing_id = reports.listing_id
          and l.owner_id = (select auth.uid())
      )
    )
  );

-- Server-only contact log: creates the enquiry snapshot and event ------------
create or replace function public.log_listing_contact(
  p_listing_id uuid,
  p_source text default 'message'
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_listing record;
  v_profile record;
  v_enquiry_id uuid;
  v_is_new boolean := false;
  v_event public.listing_event_type;
begin
  if v_uid is null then
    raise exception 'Sign in to contact an owner.' using errcode = '42501';
  end if;

  if p_source not in ('call', 'whatsapp', 'message') then
    raise exception 'Choose a valid contact method.' using errcode = '22023';
  end if;

  select l.id, l.owner_id, l.title, l.status
    into v_listing
  from public.listings l
  where l.id = p_listing_id;

  if not found or v_listing.status <> 'approved' then
    raise exception 'Listing not found.' using errcode = 'P0002';
  end if;

  if v_listing.owner_id = v_uid then
    raise exception 'You cannot contact your own listing.' using errcode = '42501';
  end if;

  select p.full_name, p.college_year, p.role
    into v_profile
  from public.profiles p
  where p.id = v_uid;

  if not found or v_profile.role <> 'student' then
    raise exception 'Only students can contact owners.' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.enquiries e
    where e.listing_id = p_listing_id
      and e.student_id = v_uid
  ) then
    v_is_new := true;
  end if;

  -- Let the contact log refresh the source on an existing enquiry without
  -- opening source edits to direct client updates.
  perform set_config('roomi.internal_enquiry_update', 'on', true);

  insert into public.enquiries (
    listing_id,
    student_id,
    owner_id,
    source,
    student_first_name,
    student_year
  )
  values (
    p_listing_id,
    v_uid,
    v_listing.owner_id,
    p_source,
    coalesce(nullif(split_part(trim(v_profile.full_name), ' ', 1), ''), 'Student'),
    v_profile.college_year
  )
  on conflict (listing_id, student_id) do update
    set source = excluded.source,
        updated_at = now()
  returning id into v_enquiry_id;

  v_event := case p_source
    when 'whatsapp' then 'whatsapp_click'::public.listing_event_type
    else 'contact_click'::public.listing_event_type
  end;

  insert into public.listing_events (listing_id, user_id, event_type)
  values (p_listing_id, v_uid, v_event);

  if v_is_new then
    insert into public.notifications (user_id, type, title, body, link)
    values (
      v_listing.owner_id,
      'new_message',
      'New student enquiry',
      coalesce(v_profile.full_name, 'A student') || ' is interested in ' || v_listing.title || '.',
      '/owner/enquiries'
    );
  end if;

  return v_enquiry_id;
end;
$$;

comment on function public.log_listing_contact(uuid, text)
  is 'Authenticated student RPC. Creates one enquiry per student/listing and logs the contact event.';

revoke all on function public.log_listing_contact(uuid, text) from public;
revoke all on function public.log_listing_contact(uuid, text) from anon;
grant execute on function public.log_listing_contact(uuid, text) to authenticated, service_role;

-- Owner analytics RPC: aggregate own listing activity without exposing rows --
create or replace function public.owner_listing_analytics(
  p_days integer default 7,
  p_limit integer default 20,
  p_offset integer default 0
)
returns table (
  listing_id uuid,
  title text,
  status public.listing_status,
  views bigint,
  saves bigint,
  contact_clicks bigint,
  enquiries bigint,
  total_count bigint
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_role public.user_role;
begin
  if auth.uid() is null then
    raise exception 'Sign in to view analytics.' using errcode = '42501';
  end if;

  select role into v_role
  from public.profiles
  where id = auth.uid();

  if not found or v_role not in ('owner', 'admin') then
    raise exception 'Only owners can view listing analytics.' using errcode = '42501';
  end if;

  if p_days not in (7, 30) then
    raise exception 'Choose a 7 or 30 day range.' using errcode = '22023';
  end if;

  if p_limit < 1 or p_limit > 50 or p_offset < 0 then
    raise exception 'Invalid pagination.' using errcode = '22023';
  end if;

  return query
  select
    l.id as listing_id,
    l.title,
    l.status,
    (
      select count(*)
      from public.listing_events e
      where e.listing_id = l.id
        and e.event_type = 'view'
        and e.created_at >= now() - make_interval(days => p_days)
    )::bigint as views,
    (
      select count(*)
      from public.listing_events e
      where e.listing_id = l.id
        and e.event_type = 'save'
        and e.created_at >= now() - make_interval(days => p_days)
    )::bigint as saves,
    (
      select count(*)
      from public.listing_events e
      where e.listing_id = l.id
        and e.event_type in ('contact_click', 'whatsapp_click', 'chat_started')
        and e.created_at >= now() - make_interval(days => p_days)
    )::bigint as contact_clicks,
    (
      select count(*)
      from public.enquiries en
      where en.listing_id = l.id
        and en.created_at >= now() - make_interval(days => p_days)
    )::bigint as enquiries,
    (count(*) over ())::bigint as total_count
  from public.listings l
  where l.owner_id = auth.uid()
  order by l.created_at desc
  limit p_limit
  offset p_offset;
end;
$$;

comment on function public.owner_listing_analytics(integer, integer, integer)
  is 'Owner-only aggregate analytics for their own listings. Never returns student rows.';

revoke all on function public.owner_listing_analytics(integer, integer, integer) from public;
revoke all on function public.owner_listing_analytics(integer, integer, integer) from anon;
grant execute on function public.owner_listing_analytics(integer, integer, integer)
  to authenticated, service_role;

-- Owner verification request RPC (service-checked, idempotent) ---------------
create or replace function public.request_owner_verification(p_message text default null)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_role public.user_role;
  v_status text;
  v_message text;
begin
  if v_uid is null then
    raise exception 'Sign in to request verification.' using errcode = '42501';
  end if;

  select role, id_verification_status
    into v_role, v_status
  from public.profiles
  where id = v_uid;

  if not found or v_role <> 'owner' then
    raise exception 'Only owners can request verification.' using errcode = '42501';
  end if;

  if v_status = 'verified' then
    raise exception 'Your account is already verified.' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.support_requests s
    where s.user_id = v_uid
      and s.topic = 'verification'
      and s.status = 'open'
  ) then
    return;
  end if;

  v_message := coalesce(
    nullif(trim(p_message), ''),
    'Please schedule a verification visit for my property.'
  );

  if char_length(v_message) < 10 or char_length(v_message) > 2000 then
    raise exception 'Add a short note between 10 and 2000 characters.' using errcode = '22023';
  end if;

  insert into public.support_requests (user_id, topic, message)
  values (v_uid, 'verification', v_message);

  update public.profiles
    set id_verification_status = 'pending',
        verification_requested_at = now()
  where id = v_uid;
end;
$$;

comment on function public.request_owner_verification(text)
  is 'Owner-only verification visit request. Creates a support request and sets pending status.';

revoke all on function public.request_owner_verification(text) from public;
revoke all on function public.request_owner_verification(text) from anon;
grant execute on function public.request_owner_verification(text) to authenticated, service_role;
