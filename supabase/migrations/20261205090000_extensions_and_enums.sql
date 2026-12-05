-- Roomi: extensions, internal schema and enum types.
-- Applied first; every later migration depends on these objects.

create extension if not exists pg_trgm with schema extensions;

-- Internal schema for data that must never be exposed directly through PostgREST.
create schema if not exists app;
revoke all on schema app from public;

-- Roles ---------------------------------------------------------------------
create type public.user_role as enum ('student', 'owner', 'admin');

-- Listings ------------------------------------------------------------------
create type public.listing_type as enum ('PG', 'Room', 'Flat');
create type public.listing_gender as enum ('Boys', 'Girls', 'Mixed');
create type public.listing_status as enum ('draft', 'pending', 'approved', 'rejected', 'hidden');
create type public.occupancy_option as enum ('Single', 'Double', 'Triple', 'Quad');
create type public.listing_event_type as enum (
  'view',
  'save',
  'contact_click',
  'chat_started',
  'whatsapp_click'
);

-- Community -----------------------------------------------------------------
create type public.roommate_looking_for as enum ('Boys', 'Girls', 'Any');
create type public.report_reason as enum (
  'fake_listing',
  'wrong_price',
  'already_rented',
  'rude_owner',
  'scam',
  'other'
);
create type public.report_status as enum ('pending', 'reviewed', 'dismissed', 'actioned');

-- Notifications and payments -------------------------------------------------
create type public.notification_type as enum (
  'new_message',
  'listing_approved',
  'listing_rejected',
  'new_review',
  'saved_search_match',
  'payment_success',
  'featured_expiring',
  'report_update'
);
create type public.plan_type as enum ('featured_30', 'featured_90');
create type public.payment_status as enum ('created', 'pending', 'paid', 'failed', 'refunded');
create type public.move_in_status as enum ('claimed', 'confirmed', 'disputed');

comment on schema app is 'Internal Roomi data. Not exposed through the Supabase Data API.';
comment on type public.user_role is 'Student, owner or platform administrator. Role changes are server-side only.';
