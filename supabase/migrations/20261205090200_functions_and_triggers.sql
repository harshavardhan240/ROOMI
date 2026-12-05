-- Roomi: helper functions, guard triggers and server-only RPCs.

-- Generic helpers ------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

comment on function public.set_updated_at() is 'Sets updated_at on row updates.';

-- Runs as the table owner so it can insert the private profile row during signup.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), ''),
    nullif(new.raw_user_meta_data ->> 'phone', ''),
    'student'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

comment on function public.handle_new_user() is 'Creates a student profile for every new auth user.';

-- Deliberately SECURITY INVOKER: it reads the caller's own profile through RLS.
-- Profiles has no policy that calls is_admin(), so there is no recursion.
create or replace function public.is_admin()
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

comment on function public.is_admin() is 'True when the current JWT belongs to an administrator.';

create or replace function public.haversine_km(
  p_lat1 double precision,
  p_lon1 double precision,
  p_lat2 double precision,
  p_lon2 double precision
)
returns double precision
language sql
immutable
parallel safe
set search_path = public, pg_temp
as $$
  select 6371.0088 * 2 * asin(
    least(
      1.0,
      sqrt(
        power(sin(radians(p_lat2 - p_lat1) / 2), 2)
        + cos(radians(p_lat1)) * cos(radians(p_lat2))
          * power(sin(radians(p_lon2 - p_lon1) / 2), 2)
      )
    )
  );
$$;

comment on function public.haversine_km(double precision, double precision, double precision, double precision)
  is 'Great-circle distance in kilometres between two coordinates.';

-- Runs as owner so it can read the college row regardless of caller.
create or replace function public.set_listing_distance()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  college_lat double precision;
  college_lon double precision;
begin
  select latitude, longitude
    into college_lat, college_lon
  from public.colleges
  where id = new.college_id;

  if college_lat is null or college_lon is null then
    new.distance_km := null;
  else
    new.distance_km := round(
      public.haversine_km(college_lat, college_lon, new.latitude, new.longitude)::numeric,
      2
    );
  end if;

  return new;
end;
$$;

-- Profile guards -------------------------------------------------------------
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- Service role and direct database maintenance have no end-user JWT.
  if auth.uid() is null then
    return new;
  end if;

  if new.id is distinct from old.id or new.created_at is distinct from old.created_at then
    raise exception 'Profile identity fields cannot be changed.' using errcode = '42501';
  end if;

  if new.role is distinct from old.role then
    if not public.is_admin() then
      raise exception 'Only administrators can change roles.' using errcode = '42501';
    end if;

    if old.role = 'admin' and new.role <> 'admin' then
      if (select count(*) from public.profiles where role = 'admin') <= 1 then
        raise exception 'Cannot remove the last administrator.' using errcode = '42501';
      end if;
    end if;
  end if;

  return new;
end;
$$;

-- Listing guards -------------------------------------------------------------
create or replace function public.guard_listing_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    return new; -- service role / database maintenance
  end if;

  if public.is_admin() then
    return new;
  end if;

  if current_setting('roomi.internal_listing_update', true) = 'on' then
    return new; -- trusted in-database jobs (cron, report moderation, view counter)
  end if;

  -- Owners may never change ownership, verification, promotion or counters.
  new.owner_id := old.owner_id;
  new.is_verified := old.is_verified;
  new.is_featured := old.is_featured;
  new.featured_until := old.featured_until;
  new.view_count := old.view_count;
  new.is_demo := old.is_demo;
  new.created_at := old.created_at;
  new.rejection_reason := old.rejection_reason;

  if old.status = 'hidden' then
    new.status := 'hidden'; -- only an admin can restore a hidden listing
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
  ) then
    new.status := 'pending';
    new.rejection_reason := null;
  end if;

  return new;
end;
$$;

comment on function public.set_listing_pending_on_edit() is 'Content edits to an approved listing send it back to moderation.';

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
    and status = 'pending';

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

comment on function public.hide_listing_after_reports() is 'Hides a listing automatically when three pending reports exist.';

-- Messaging ------------------------------------------------------------------
create or replace function public.set_conversation_last_message_at()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.conversations
    set last_message_at = new.created_at
  where id = new.conversation_id;
  return new;
end;
$$;

create or replace function public.guard_message_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if new.id is distinct from old.id
    or new.conversation_id is distinct from old.conversation_id
    or new.sender_id is distinct from old.sender_id
    or new.content is distinct from old.content
    or new.created_at is distinct from old.created_at
  then
    raise exception 'Only the read flag can be changed on a message.' using errcode = '42501';
  end if;

  return new;
end;
$$;

-- Notifications --------------------------------------------------------------
create or replace function public.guard_notification_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    return new;
  end if;

  new.user_id := old.user_id;
  new.type := old.type;
  new.title := old.title;
  new.body := old.body;
  new.link := old.link;
  new.created_at := old.created_at;

  return new;
end;
$$;

-- Reviews --------------------------------------------------------------------
create or replace function public.guard_review_update()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if new.id is distinct from old.id
    or new.listing_id is distinct from old.listing_id
    or new.reviewer_id is distinct from old.reviewer_id
    or new.created_at is distinct from old.created_at
    or new.is_flagged is distinct from old.is_flagged
  then
    raise exception 'Review identity and moderation fields cannot be changed.' using errcode = '42501';
  end if;

  if new.reviewer_id = auth.uid() then
    new.owner_reply := old.owner_reply;
  else
    new.rating := old.rating;
    new.comment := old.comment;
  end if;

  return new;
end;
$$;

-- Event triggers -------------------------------------------------------------
create or replace function public.log_saved_listing_event()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.listing_events (listing_id, user_id, event_type)
  values (new.listing_id, new.user_id, 'save');
  return new;
end;
$$;

create or replace function public.log_chat_started_event()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.listing_events (listing_id, user_id, event_type)
  values (new.listing_id, new.student_id, 'chat_started');
  return new;
end;
$$;

-- Public-profile projection --------------------------------------------------
create or replace function app.sync_profile_public()
returns trigger
language plpgsql
security definer
set search_path = app, public, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    delete from app.profile_public where id = old.id;
    return old;
  end if;

  insert into app.profile_public (id, full_name, avatar_url, role)
  values (new.id, new.full_name, new.avatar_url, new.role)
  on conflict (id) do update
    set full_name = excluded.full_name,
        avatar_url = excluded.avatar_url,
        role = excluded.role;

  return new;
end;
$$;

-- Server-only RPCs -----------------------------------------------------------
create or replace function public.set_user_role(
  p_actor_id uuid,
  p_user_id uuid,
  p_new_role public.user_role
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_is_admin boolean;
  old_role public.user_role;
  admin_count integer;
begin
  select exists (
    select 1 from public.profiles
    where id = p_actor_id and role = 'admin'
  ) into actor_is_admin;

  if not actor_is_admin then
    raise exception 'Only administrators can change roles.' using errcode = '42501';
  end if;

  if p_new_role is null then
    raise exception 'A role is required.' using errcode = '22023';
  end if;

  select role into old_role
  from public.profiles
  where id = p_user_id
  for update;

  if not found then
    raise exception 'Profile not found.' using errcode = 'P0002';
  end if;

  if old_role = p_new_role then
    return;
  end if;

  if old_role = 'admin' and p_new_role <> 'admin' then
    select count(*) into admin_count
    from public.profiles
    where role = 'admin';

    if admin_count <= 1 then
      raise exception 'Cannot remove the last administrator.' using errcode = '42501';
    end if;
  end if;

  update public.profiles set role = p_new_role where id = p_user_id;
end;
$$;

comment on function public.set_user_role(uuid, uuid, public.user_role)
  is 'Service-role only. The server verifies the actor is an admin before calling this.';

create or replace function public.increment_view_count(
  p_listing_id uuid,
  p_user_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.listings
    set view_count = view_count + 1
  where id = p_listing_id
    and status = 'approved';

  if not found then
    return;
  end if;

  insert into public.listing_events (listing_id, user_id, event_type)
  values (p_listing_id, p_user_id, 'view');
end;
$$;

comment on function public.increment_view_count(uuid, uuid)
  is 'Service-role only. The only supported way to change view_count.';

create or replace function public.log_listing_event(
  p_listing_id uuid,
  p_event_type public.listing_event_type,
  p_user_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if p_event_type not in ('contact_click', 'whatsapp_click') then
    raise exception 'This event type is recorded by another path.' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.listings
    where id = p_listing_id and status = 'approved'
  ) then
    raise exception 'Listing not found.' using errcode = 'P0002';
  end if;

  insert into public.listing_events (listing_id, user_id, event_type)
  values (p_listing_id, p_user_id, p_event_type);
end;
$$;

comment on function public.log_listing_event(uuid, public.listing_event_type, uuid)
  is 'Service-role only. Records owner-contact clicks with lead proof.';

create or replace function public.clear_expired_features()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform set_config('roomi.internal_listing_update', 'on', true);
  update public.listings
    set is_featured = false,
        featured_until = null
  where is_featured
    and featured_until is not null
    and featured_until <= now();
end;
$$;

comment on function public.clear_expired_features() is 'Hourly pg_cron job: removes expired featured placements.';

-- Triggers -------------------------------------------------------------------
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create trigger trg_profiles_10_guard
  before update on public.profiles
  for each row execute function public.guard_profile_update();

create trigger trg_profiles_20_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger trg_profiles_30_sync_public
  after insert or update of full_name, avatar_url, role or delete on public.profiles
  for each row execute function app.sync_profile_public();

create trigger trg_listings_10_distance
  before insert or update of college_id, latitude, longitude on public.listings
  for each row execute function public.set_listing_distance();

create trigger trg_listings_20_guard
  before update on public.listings
  for each row execute function public.guard_listing_update();

create trigger trg_listings_30_pending
  before update on public.listings
  for each row execute function public.set_listing_pending_on_edit();

create trigger trg_listings_40_updated_at
  before update on public.listings
  for each row execute function public.set_updated_at();

create trigger trg_reviews_10_guard
  before update on public.reviews
  for each row execute function public.guard_review_update();

create trigger trg_messages_10_guard
  before update on public.messages
  for each row execute function public.guard_message_update();

create trigger trg_messages_20_touch_conversation
  after insert on public.messages
  for each row execute function public.set_conversation_last_message_at();

create trigger trg_notifications_10_guard
  before update on public.notifications
  for each row execute function public.guard_notification_update();

create trigger trg_reports_10_hide_listing
  after insert or update of status on public.reports
  for each row execute function public.hide_listing_after_reports();

create trigger trg_saved_listings_10_log_event
  after insert on public.saved_listings
  for each row execute function public.log_saved_listing_event();

create trigger trg_conversations_10_log_event
  after insert on public.conversations
  for each row execute function public.log_chat_started_event();

-- Function privileges --------------------------------------------------------
-- Trigger functions are never called through the Data API.
revoke all on function public.set_updated_at() from public;
revoke all on function public.handle_new_user() from public;
revoke all on function public.set_listing_distance() from public;
revoke all on function public.guard_profile_update() from public;
revoke all on function public.guard_listing_update() from public;
revoke all on function public.set_listing_pending_on_edit() from public;
revoke all on function public.hide_listing_after_reports() from public;
revoke all on function public.set_conversation_last_message_at() from public;
revoke all on function public.guard_message_update() from public;
revoke all on function public.guard_notification_update() from public;
revoke all on function public.guard_review_update() from public;
revoke all on function public.log_saved_listing_event() from public;
revoke all on function public.log_chat_started_event() from public;
revoke all on function app.sync_profile_public() from public;

revoke all on function public.set_updated_at() from anon, authenticated;
revoke all on function public.handle_new_user() from anon, authenticated;
revoke all on function public.set_listing_distance() from anon, authenticated;
revoke all on function public.guard_profile_update() from anon, authenticated;
revoke all on function public.guard_listing_update() from anon, authenticated;
revoke all on function public.set_listing_pending_on_edit() from anon, authenticated;
revoke all on function public.hide_listing_after_reports() from anon, authenticated;
revoke all on function public.set_conversation_last_message_at() from anon, authenticated;
revoke all on function public.guard_message_update() from anon, authenticated;
revoke all on function public.guard_notification_update() from anon, authenticated;
revoke all on function public.guard_review_update() from anon, authenticated;
revoke all on function public.log_saved_listing_event() from anon, authenticated;
revoke all on function public.log_chat_started_event() from anon, authenticated;
revoke all on function app.sync_profile_public() from anon, authenticated;

-- RLS policies need a cheap, callable admin check.
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- Pure helper: server-side use only.
revoke all on function public.haversine_km(double precision, double precision, double precision, double precision) from public;
revoke all on function public.haversine_km(double precision, double precision, double precision, double precision) from anon, authenticated;
grant execute on function public.haversine_km(double precision, double precision, double precision, double precision) to service_role;

-- Admin and analytics writes must go through the server.
revoke all on function public.set_user_role(uuid, uuid, public.user_role) from public;
revoke all on function public.set_user_role(uuid, uuid, public.user_role) from anon, authenticated;
grant execute on function public.set_user_role(uuid, uuid, public.user_role) to service_role;

revoke all on function public.increment_view_count(uuid, uuid) from public;
revoke all on function public.increment_view_count(uuid, uuid) from anon, authenticated;
grant execute on function public.increment_view_count(uuid, uuid) to service_role;

revoke all on function public.log_listing_event(uuid, public.listing_event_type, uuid) from public;
revoke all on function public.log_listing_event(uuid, public.listing_event_type, uuid) from anon, authenticated;
grant execute on function public.log_listing_event(uuid, public.listing_event_type, uuid) to service_role;

revoke all on function public.clear_expired_features() from public;
revoke all on function public.clear_expired_features() from anon, authenticated;
