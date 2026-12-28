-- Roomi: async listing inquiries (Part 6.3B).
--
-- Additive and re-runnable. One message from a signed-in student (tenant) to
-- the owner of an approved listing. Owners move status new -> contacted ->
-- closed; tenants can only read their own inquiries. Neither tenants nor
-- owners can delete inquiries. The unique partial index prevents a second
-- open inquiry for the same tenant/listing pair.
--
-- Also widens `reviews_reviewer_insert` so sending an inquiry unlocks reviews
-- for that listing (the legacy `enquiries` lead log still counts too).

create table if not exists public.inquiries (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  tenant_id uuid not null references public.profiles (id) on delete cascade,
  message text not null check (char_length(message) between 10 and 1000),
  status text not null default 'new' check (status in ('new', 'contacted', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.inquiries is
  'Async listing inquiries from students to listing owners. Tenants insert and read their own; owners of the listing read and update status only.';
comment on column public.inquiries.message is
  'Student message, 10-1000 characters. Immutable after insert (owners only receive column-level update on status).';
comment on column public.inquiries.status is
  'Owner-managed inquiry progress: new -> contacted -> closed.';

create index if not exists inquiries_listing_idx
  on public.inquiries (listing_id, created_at desc);

create index if not exists inquiries_tenant_idx
  on public.inquiries (tenant_id, created_at desc);

create index if not exists inquiries_status_idx
  on public.inquiries (status, created_at desc);

-- At most one open inquiry per tenant/listing. Closed inquiries can be
-- followed by a new inquiry later.
create unique index if not exists inquiries_open_unique
  on public.inquiries (listing_id, tenant_id)
  where status in ('new', 'contacted');

drop trigger if exists trg_inquiries_10_updated_at on public.inquiries;
create trigger trg_inquiries_10_updated_at
  before update on public.inquiries
  for each row execute function public.set_updated_at();

alter table public.inquiries enable row level security;

drop policy if exists "inquiries_participant_read" on public.inquiries;
create policy "inquiries_participant_read"
  on public.inquiries for select to authenticated
  using (
    tenant_id = (select auth.uid())
    or exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.owner_id = (select auth.uid())
    )
  );

drop policy if exists "inquiries_student_insert" on public.inquiries;
create policy "inquiries_student_insert"
  on public.inquiries for insert to authenticated
  with check (
    tenant_id = (select auth.uid())
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'student'
    )
    and exists (
      select 1 from public.listings l
      where l.id = listing_id
        and l.status = 'approved'
        and l.is_demo = false
        and l.is_available = true
        and l.vacant_beds > 0
        and l.owner_id <> (select auth.uid())
    )
  );

drop policy if exists "inquiries_owner_update" on public.inquiries;
create policy "inquiries_owner_update"
  on public.inquiries for update to authenticated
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

revoke all on public.inquiries from anon, authenticated;
grant select, insert on public.inquiries to authenticated;
-- Owners may only change status; identity, listing and message stay immutable.
grant update (status) on public.inquiries to authenticated;
grant all on public.inquiries to service_role;

-- Reviews: sending an inquiry also unlocks reviewing that room --------------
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
        select 1 from public.inquiries i
        where i.listing_id = reviews.listing_id
          and i.tenant_id = (select auth.uid())
      )
      or exists (
        select 1 from public.move_in_confirmations m
        where m.listing_id = reviews.listing_id
          and m.student_id = (select auth.uid())
      )
    )
  );
