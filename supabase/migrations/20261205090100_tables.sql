-- Roomi: core tables, constraints and indexes.

-- Colleges -------------------------------------------------------------------
create table public.colleges (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 200),
  city text not null check (char_length(city) between 2 and 120),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (name, city)
);

comment on table public.colleges is 'Colleges and campuses Roomi serves. Coordinates are the campus centre used for distance calculations.';

-- Profiles -------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  avatar_url text,
  phone text check (phone is null or char_length(phone) <= 20),
  role public.user_role not null default 'student',
  college_id uuid references public.colleges (id) on delete set null,
  college_year text check (
    college_year is null
    or college_year in ('1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', 'Graduate')
  ),
  branch text check (branch is null or char_length(branch) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'Private profile data. Only the owner (and server-side service role) may read a full row; public data is exposed through public.public_profiles.';

-- Safe public projection of profiles. Lives in the non-exposed app schema and
-- is read through the public.public_profiles view, so phone and college details
-- can never leak through a PostgREST table query.
create table app.profile_public (
  id uuid primary key references public.profiles (id) on delete cascade,
  full_name text not null default '' check (char_length(full_name) <= 120),
  avatar_url text,
  role public.user_role not null default 'student'
);

-- Listings -------------------------------------------------------------------
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  college_id uuid not null references public.colleges (id) on delete restrict,
  title text not null check (char_length(title) between 5 and 140),
  description text not null check (char_length(description) <= 6000),
  type public.listing_type not null,
  gender public.listing_gender not null,
  address text not null check (char_length(address) between 3 and 300),
  area text not null check (char_length(area) between 2 and 120),
  maps_link text check (maps_link is null or char_length(maps_link) <= 500),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  distance_km numeric(6, 2) check (distance_km is null or distance_km >= 0),
  monthly_rent integer not null check (monthly_rent > 0),
  deposit integer not null default 0 check (deposit >= 0),
  occupancy public.occupancy_option[] not null default '{}',
  wifi boolean not null default false,
  food boolean not null default false,
  ac boolean not null default false,
  laundry boolean not null default false,
  parking boolean not null default false,
  hot_water boolean not null default false,
  cctv boolean not null default false,
  power_backup boolean not null default false,
  house_rules text check (house_rules is null or char_length(house_rules) <= 4000),
  status public.listing_status not null default 'draft',
  rejection_reason text check (rejection_reason is null or char_length(rejection_reason) <= 1000),
  is_available boolean not null default true,
  is_verified boolean not null default false,
  is_featured boolean not null default false,
  featured_until timestamptz,
  view_count integer not null default 0 check (view_count >= 0),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint listings_rejected_has_reason check (status <> 'rejected' or rejection_reason is not null),
  constraint listings_featured_has_expiry check (featured_until is null or is_featured)
);

comment on table public.listings is 'PGs, rooms and flats. Public queries must use listings_with_stats for card data.';
comment on column public.listings.is_demo is 'True only for staging demo data. Never set for real listings.';
comment on column public.listings.distance_km is 'Computed by trigger from the listing coordinates and its college centre.';

create table public.listing_photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  path text not null check (char_length(path) between 3 and 500),
  display_order smallint not null default 0 check (display_order between 0 and 20),
  created_at timestamptz not null default now(),
  unique (listing_id, path)
);

-- Engagement -----------------------------------------------------------------
create table public.saved_listings (
  user_id uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  saved_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  reviewer_id uuid not null references public.profiles (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 2000),
  owner_reply text check (owner_reply is null or char_length(owner_reply) <= 2000),
  is_flagged boolean not null default false,
  created_at timestamptz not null default now(),
  unique (listing_id, reviewer_id)
);

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  unique (listing_id, student_id),
  constraint conversations_distinct_participants check (student_id <> owner_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type public.notification_type not null,
  title text not null check (char_length(title) between 1 and 200),
  body text not null check (char_length(body) <= 2000),
  link text check (link is null or char_length(link) <= 500),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.roommate_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  looking_for public.roommate_looking_for not null,
  budget_min integer not null check (budget_min >= 0),
  budget_max integer not null check (budget_max >= budget_min),
  preferred_area text not null check (char_length(preferred_area) between 2 and 120),
  college_year text check (
    college_year is null
    or college_year in ('1st Year', '2nd Year', '3rd Year', '4th Year', '5th Year', 'Graduate')
  ),
  branch text check (branch is null or char_length(branch) <= 120),
  description text not null check (char_length(description) between 1 and 3000),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  reported_by uuid not null references public.profiles (id) on delete cascade,
  reason public.report_reason not null,
  description text check (description is null or char_length(description) <= 2000),
  status public.report_status not null default 'pending',
  created_at timestamptz not null default now(),
  unique (listing_id, reported_by)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  razorpay_order_id text,
  razorpay_payment_id text,
  amount_paise integer not null check (amount_paise > 0),
  status public.payment_status not null default 'created',
  plan_type public.plan_type not null,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.listing_events (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  event_type public.listing_event_type not null,
  created_at timestamptz not null default now()
);

create table public.move_in_confirmations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  student_id uuid not null references public.profiles (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  status public.move_in_status not null default 'claimed',
  created_at timestamptz not null default now(),
  unique (listing_id, student_id)
);

create table public.admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.profiles (id) on delete set null,
  action text not null check (char_length(action) between 1 and 120),
  entity_type text not null check (char_length(entity_type) between 1 and 80),
  entity_id text not null check (char_length(entity_id) between 1 and 120),
  metadata jsonb,
  created_at timestamptz not null default now()
);

comment on table public.admin_audit_log is 'Append-only record of privileged admin actions. Written by server-side code only.';

-- Indexes --------------------------------------------------------------------
create index colleges_active_idx on public.colleges (is_active) where is_active;

create index profiles_role_idx on public.profiles (role);
create index profiles_college_id_idx on public.profiles (college_id);

create index listings_filter_idx
  on public.listings (status, is_available, type, gender, monthly_rent);
create index listings_created_at_idx on public.listings (created_at desc);
create index listings_featured_idx on public.listings (is_featured) where is_featured;
create index listings_college_id_idx on public.listings (college_id);
create index listings_owner_id_idx on public.listings (owner_id, created_at desc);
create index listings_title_trgm_idx on public.listings using gin (title extensions.gin_trgm_ops);
create index listings_area_trgm_idx on public.listings using gin (area extensions.gin_trgm_ops);
create index listings_address_trgm_idx on public.listings using gin (address extensions.gin_trgm_ops);

create index listing_photos_listing_id_idx on public.listing_photos (listing_id, display_order);
create index saved_listings_listing_id_idx on public.saved_listings (listing_id);
create index reviews_listing_id_idx on public.reviews (listing_id, created_at desc);
create index reviews_reviewer_id_idx on public.reviews (reviewer_id);
create index conversations_student_idx on public.conversations (student_id, last_message_at desc);
create index conversations_owner_idx on public.conversations (owner_id, last_message_at desc);
create index messages_conversation_idx on public.messages (conversation_id, created_at);
create index messages_unread_idx on public.messages (conversation_id) where not is_read;
create index notifications_user_idx on public.notifications (user_id, is_read, created_at desc);
create index roommate_posts_active_idx on public.roommate_posts (is_active, created_at desc);
create index reports_listing_pending_idx on public.reports (listing_id) where status = 'pending';
create index reports_reported_by_idx on public.reports (reported_by);
create index payments_owner_idx on public.payments (owner_id, created_at desc);
create index payments_listing_idx on public.payments (listing_id);
create unique index payments_razorpay_order_idx on public.payments (razorpay_order_id) where razorpay_order_id is not null;
create unique index payments_razorpay_payment_idx on public.payments (razorpay_payment_id) where razorpay_payment_id is not null;
create index listing_events_listing_idx on public.listing_events (listing_id, created_at desc);
create index listing_events_type_idx on public.listing_events (listing_id, event_type, created_at desc);
create index move_in_listing_idx on public.move_in_confirmations (listing_id);
