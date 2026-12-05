# BUILD PROMPT PACK: Student Housing Platform (Web + Mobile)

> HOW TO USE THIS FILE
>
> 1. Paste **PART 0** first. It sets context and rules for the whole project.
> 2. Then paste ONE part at a time (Part 1, then 2, ...). Never paste several at once.
> 3. Each part has: Goal, Depends on, Tasks, Acceptance criteria, Deliverable report. The agent must finish, report, and WAIT for "continue".
> 4. Replace `{{APP_NAME}}`, `{{DOMAIN}}`, `{{PRIMARY_COLLEGE}}` before starting.

---

# PART 0: PROJECT CONTEXT AND GLOBAL RULES (paste first, keep for the whole project)

## 0.1 What we are building

**{{APP_NAME}}** is a housing platform for college students in India. After first year, students leave hostels and have to find PGs, rented rooms and flats near campus. Searching is slow and unreliable today (brokers, WhatsApp groups, word of mouth). {{APP_NAME}} makes it fast, trustworthy and transparent.

The first launch area is the neighborhood around **{{PRIMARY_COLLEGE}}** (Ramapuram, Chennai). The product must NOT hard-code a college name in its branding. Colleges and areas are **data** (a `colleges` table), so more colleges and cities can be added later without code changes.

## 0.2 Users

| Role                 | Can do                                                                                                                  |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Visitor (logged out) | Browse and search listings, view details. Cannot see owner phone numbers.                                               |
| Student              | Everything a visitor can, plus save listings, chat with owners, write reviews, post roommate requests, report listings. |
| Owner                | List and manage properties, see enquiries and analytics, reply to chats and reviews, buy featured placement.            |
| Admin                | Approve/reject/verify listings, handle reports, manage users, view platform stats.                                      |

## 0.3 Business model (design the product so it supports this)

Revenue comes mainly from the **owner's vacancy**, not from students.

1. Featured listings (paid placement).
2. Pay-per-lead or fee per confirmed move-in (later).
3. Paid verification visits (later).
   Therefore the system must **track enquiries and outcomes per listing** (views, saves, contact clicks, chats started, "filled via platform" status). Owner phone numbers are hidden from logged-out visitors, and contact actions are logged so we can show owners proof of leads.

## 0.4 Tech stack (do not substitute without asking)

- Web: Next.js (App Router), TypeScript, Tailwind CSS, Framer Motion
- Backend/DB: Supabase (PostgreSQL, Auth, Storage, Realtime, pg_cron)
- Forms and validation: React Hook Form + Zod
- Maps: Google Maps JavaScript API (web); design the map component behind an interface so it can be swapped for MapLibre/OpenStreetMap
- Payments: Razorpay
- Email: Resend
- Monitoring: Sentry, Vercel Analytics
- Rate limiting: Upstash Redis
- Mobile: React Native + Expo (Expo Router), NativeWind
- Tests: Vitest (unit), Playwright (e2e), k6 (load)
- Hosting: Vercel (web), EAS (mobile), Supabase (backend)

## 0.5 Repository structure

```
/web            Next.js app
/mobile         Expo app
/shared         Types, constants, validators shared by web and mobile
/supabase       migrations/, seed/, functions/
/loadtest       k6 scripts
/docs           DESIGN.md, SECURITY.md, TESTING.md, DEPLOYMENT.md, API.md
```

## 0.6 Global engineering rules (apply to EVERY part)

1. **Server Components by default.** Client Components only for interactivity.
2. **Never trust the client** for roles, prices, approvals or payment status. Enforce on the server and in Row Level Security (RLS).
3. **Secrets:** only `NEXT_PUBLIC_` variables may reach the browser. The Supabase service role key, Razorpay secret, webhook secret, and any AI/email keys are server-only. Maintain `.env.example` with fake values. `.env*` files are git-ignored.
4. **Validation:** every API route and server action validates input with Zod. Return consistent error shapes.
5. **Every data screen** has loading, empty and error states.
6. **Every list is paginated** with a server-enforced maximum page size. Never `select('*')` on list queries.
7. **Database changes** go in new, ordered, re-runnable migration files in `/supabase/migrations`. Never edit an applied migration.
8. **Row Level Security** is enabled on every table. Each table has explicit policies per operation (select/insert/update/delete). No `for all` policies that mix read and write for different parties.
9. **No fake data in production code paths.** Seed data lives only in `/supabase/seed` and is clearly labeled demo.
10. **Accessibility:** WCAG AA contrast, keyboard navigation, focus rings, alt text, aria-labels, `prefers-reduced-motion` respected.
11. **Responsive:** mobile-first. Test at 360, 390, 768, 1024, 1440 px. No horizontal scroll. Touch targets at least 44 px.
12. **Commits:** small, logical, clear messages.
13. **Comments** only where logic is non-obvious.
14. **Branding strings** (app name, colors, social links, support email) come from one config file, never scattered.

## 0.7 How you must work in every part

1. Start by restating the plan for the part in a short list and flag assumptions. Ask only if truly blocked.
2. Build the part completely. No placeholder TODOs for core behavior.
3. Run the build, lint, type-check and any tests. Fix failures.
4. End with a **Deliverable report**:
   - What was built (files created/changed)
   - Commands to run it
   - Manual test checklist for me
   - Anything I must configure (keys, dashboard settings)
   - Known limitations or risks
5. **Stop and wait** for me to say "continue".
6. If something I asked for is a bad idea (security, scalability, UX), say so and propose an alternative.

Reply "Ready" when you understand. Do not write code yet.

---

# PART 1: PROJECT SETUP AND TOOLING

**Goal:** A clean, deployable skeleton with tooling, environments and config.
**Depends on:** Part 0.

## Tasks

1. Create the monorepo structure from 0.5. Initialize `/web` with Next.js (App Router, TypeScript, Tailwind, ESLint, `src/` directory).
2. Configure Prettier, ESLint, strict TypeScript, path aliases (`@/`), and `lint`, `typecheck`, `test`, `build` npm scripts.
3. Add `.gitignore`, `.env.example` (every variable documented with a comment), and a `README.md` with setup instructions.
4. Create `src/config/site.ts` holding: app name, tagline, support email, social links, primary college defaults, feature flags.
5. Create `/shared` with TypeScript types (Listing, Profile, Review, Message, etc.), constants (listing types, genders, amenities list, plan types), and Zod schemas. Make it importable from `/web`.
6. Create two Supabase environments (document the steps): **staging** and **production**. Add `/supabase/config` notes for each. Never share keys between them.
7. Add Supabase clients: browser client, server client (cookie-based), and an admin client (service role, server only, in a file guarded so it can never be imported from client code, e.g. `import 'server-only'`).
8. Add middleware that refreshes the Supabase session on every request.
9. Add GitHub Actions workflow: install, lint, typecheck, unit tests, build on every push and pull request.
10. Add Sentry and Vercel Analytics wiring (disabled when env vars are absent).
11. Add global error pages: `not-found.tsx`, `error.tsx`, `global-error.tsx`.

## Acceptance criteria

- `npm run lint`, `typecheck`, `build` all pass.
- App runs locally and shows a placeholder home page.
- Importing the admin client in a client component fails the build.
- No secret appears in `.next/static` after build (verify with grep).

---

# PART 2: DATABASE, SECURITY POLICIES AND STORAGE

**Goal:** The complete, secure database as migrations.
**Depends on:** Part 1.

## 2.1 Tables

Create these tables with sensible types, defaults, foreign keys with `on delete` rules, and check constraints:

- `colleges` (id, name, city, latitude, longitude, is_active). Seed one row for the primary college. Coordinates: look up and confirm the real location; store in the seed file and note the source.
- `profiles` (id FK auth.users, full_name, avatar_url, phone, role [student/owner/admin], college_id, college_year, branch, created_at)
- `listings` (id, owner_id, college_id, title, description, type [PG/Room/Flat], gender [Boys/Girls/Mixed], address, area, maps_link, latitude, longitude, distance_km (computed), monthly_rent, deposit, occupancy options, amenity booleans [wifi, food, ac, laundry, parking, hot_water, cctv, power_backup], house rules text, status [draft/pending/approved/rejected/hidden], rejection_reason, is_available, is_verified, is_featured, featured_until, view_count, created_at, updated_at)
- `listing_photos` (id, listing_id, path, display_order, created_at)
- `saved_listings` (user_id, listing_id, saved_at; unique pair)
- `reviews` (id, listing_id, reviewer_id, rating 1-5, comment, owner_reply, is_flagged, created_at; unique(listing_id, reviewer_id))
- `conversations` (id, listing_id, student_id, owner_id, created_at, last_message_at; unique(listing_id, student_id))
- `messages` (id, conversation_id, sender_id, content, is_read, created_at)
- `notifications` (id, user_id, type, title, body, link, is_read, created_at)
- `roommate_posts` (id, user_id, looking_for, budget_min, budget_max, preferred_area, college_year, branch, description, is_active, created_at)
- `reports` (id, listing_id, reported_by, reason, description, status, created_at; unique(listing_id, reported_by))
- `payments` (id, owner_id, listing_id, razorpay_order_id, razorpay_payment_id, amount_paise, status, plan_type, expires_at, created_at)
- `listing_events` (id, listing_id, user_id nullable, event_type [view/save/contact_click/chat_started/whatsapp_click], created_at) for analytics and lead proof
- `move_in_confirmations` (id, listing_id, student_id, owner_id, status [claimed/confirmed/disputed], created_at) for future commission

## 2.2 Functions, triggers and views

- Trigger: create a `profiles` row on signup (role always `student` by default; set `search_path` explicitly on all `security definer` functions).
- `is_admin()` helper function.
- `updated_at` auto-update trigger.
- Trigger: when an owner edits core fields of an approved listing, set status back to `pending`.
- Trigger: auto-set listing status to `hidden` when it has 3 or more pending reports.
- RPC `increment_view_count(listing_id)` (the only way view counts change).
- Function to compute distance from the college (Haversine) and a trigger to fill `distance_km` on insert/update.
- View `listings_with_stats`: approved listings with first photo path, average rating, review count, and distance. This is the one source for list pages (no N+1).
- View `public_profiles`: id, full_name, avatar_url, role only (safe public subset).

## 2.3 Row Level Security (enable on EVERY table)

Write explicit policies. Required rules:

- `profiles`: a user can read and update only their own row. A user can NEVER change their own `role`. Public data comes only through `public_profiles`. Role changes happen only via an admin-only function.
- `listings`: public can read `approved` listings; owners can read all their own; owners can insert with `owner_id = auth.uid()` and status limited to draft/pending; owners can update their own but not `is_verified`, `is_featured`, `status = approved`; admins can do anything.
- `listing_photos`: public read for photos of approved listings; owners write only for their own listings.
- `saved_listings`: user manages only their own.
- `reviews`: public read (excluding flagged), insert only as yourself and only once per listing, update only your own comment/rating, owners can write only `owner_reply` on reviews of their listings.
- `conversations` and `messages`: only participants can read; insert only as yourself and only into conversations you belong to; recipients can update `is_read` only.
- `notifications`: users read and mark-read only their own; inserts happen only server-side.
- `reports`: users insert and read their own; admins read and update all.
- `payments`: users can only SELECT their own; no client insert/update (server with service role only).
- `listing_events`: inserts via RPC only; owners read events for their own listings; admins read all.
- `roommate_posts`: public read of active posts; users manage their own.
- Admin override policies using `is_admin()` where needed.

## 2.4 Indexes (for real query patterns)

- Composite index on listings for the main filter: `(status, is_available, type, gender, monthly_rent)`.
- `created_at desc`, `is_featured`, `college_id`.
- `pg_trgm` GIN indexes on title, area, address.
- `messages(conversation_id, created_at)`, `notifications(user_id, is_read, created_at desc)`, `reviews(listing_id)`, `listing_events(listing_id, created_at)`.

## 2.5 Storage

- Buckets: `listing-photos` (public read; authenticated write only into a folder named with the user's id), `avatars` (same pattern).
- Storage policies: size limit, allowed MIME types (jpeg, png, webp), owner-only delete.

## 2.6 Realtime and scheduled jobs

- Enable Realtime only on `messages` and `notifications`.
- pg_cron job (hourly): clear `is_featured` for listings whose `featured_until` has passed.

## 2.7 Seed (staging only)

Create `/supabase/seed/demo.sql` with about 12 demo listings across Ramapuram, Porur, Mugalivakkam, Valasaravakkam, Manapakkam, Kattupakkam, clearly flagged as demo data (`is_demo` column or title prefix) and never run in production.

## Acceptance criteria

- Migrations apply cleanly on a fresh Supabase project.
- Supabase Security Advisor shows zero warnings.
- **RLS test script** (`/supabase/tests/rls.test.sql` or a TypeScript test using two test users): proves that user A cannot read or modify user B's messages, saved items, payments or private listings; that a user cannot change their own role; that anonymous requests to private tables return nothing.
- `curl` against the REST API with only the anon key returns no private data.

---

# PART 3: DESIGN SYSTEM AND GLOBAL UI

**Goal:** A distinctive, consistent design foundation that does not look like generic AI output.
**Depends on:** Part 1.

## 3.1 Write `/docs/DESIGN.md` first (and read it before every later UI task)

Include:

- **Personality:** trustworthy, warm, modern, slightly futuristic. Students are on phones; owners may be older and less technical, so clarity wins over flash.
- **Colors** (as Tailwind theme tokens, one accent only): background, surface, border, text, muted text, primary accent, success, warning, danger. Define both dark and light themes. Dark-first.
- **Typography:** a distinctive heading font (e.g. Space Grotesk) and a clean body font (e.g. Inter), via `next/font`. Define the type scale.
- **Spacing and shape:** 8px grid, card radius, chip radius, border opacity, shadow/glow rules.
- **Motion rules:** max two animation types; entrance fade/slide, hover lift; all disabled under `prefers-reduced-motion`.
- **Do not:** purple-blue gradient backgrounds everywhere, glassmorphism on every surface, emoji icons, "three identical feature cards" layouts, stock illustrations, lorem ipsum.
- **Icons:** one set only (Lucide).
- **Imagery:** real property photos are the hero; the UI stays quiet around them.
- **Copy tone:** plain, human, specific ("Find a room before your semester starts"), not buzzwords.

## 3.2 Build the component library (`/web/src/components/ui`)

Button (variants, sizes, loading), Input, Textarea, Select, Checkbox, Switch, RangeSlider, Badge/Chip, Card, Modal, Drawer/BottomSheet, Tabs, Toast, Skeleton, Avatar, Rating (display and input), Pagination/LoadMore, EmptyState, ErrorState, Tooltip, Dropdown, Breadcrumbs.

- Fully typed, accessible, themable by tokens.
- A `/dev/components` page (disabled in production) showing every component and state.

## 3.3 Layout

- Navbar: logo, links, search entry, notification bell, user menu; hamburger/drawer on mobile.
- Mobile bottom navigation for key actions (Home, Search, Saved, Chat, Profile).
- Footer with About, Contact, Privacy, Terms, social links from config.
- Theme toggle with no flash on load.
- Page container, section, and grid utilities.

## Acceptance criteria

- Lighthouse accessibility 95+ on the component page.
- Looks correct at all five widths. Keyboard-only navigation works for all components.
- No hard-coded colors outside the token file.

---

# PART 4: AUTHENTICATION AND ROLES

**Goal:** Secure signup/login with role-aware flows.
**Depends on:** Parts 2, 3.

## Tasks

1. Pages: signup, login, forgot password, reset password, verify email, onboarding.
2. Methods: email + password and Google OAuth.
3. Signup asks "I'm a student" or "I'm a PG owner". **The role chosen at signup is only a request**: owners start as `owner` role through a safe server-side function, and `admin` can never be self-assigned. Never read roles from `user_metadata`.
4. Onboarding collects: name, phone (validated Indian format), college, year, branch (students); business/property basics (owners).
5. Middleware: protect `/dashboard`, `/saved`, `/chat`, `/profile`, `/add-listing`, `/admin`. Redirect logged-out users to login with a `next` param (validated to prevent open redirects). Role-based access: only owners reach owner pages, only admins reach `/admin`.
6. On the server always use `supabase.auth.getUser()`, never `getSession()`, for authorization decisions.
7. Add a reusable server helper `requireUser()` and `requireRole('admin')`, used in every protected route and server action.
8. Rate-limit login, signup and password reset.
9. Account settings: change password, delete account (with confirmation; cascade behavior documented).

## Acceptance criteria

- Playwright tests: signup, verify, login, logout, wrong password, protected-route redirect, role redirect.
- A student cannot access `/admin` or owner pages by URL.
- A student cannot make themselves an owner or admin via any API call (test it).

---

# PART 5: HOME PAGE AND PUBLIC PAGES

**Goal:** A convincing, fast landing experience.
**Depends on:** Parts 3, 4.

## Tasks

1. **Hero:** headline, subline, prominent search (area/college + type + budget), real stat counters pulled from the database (listings, areas, students).
2. **How it works:** 3 steps, written specifically for finding a PG.
3. **Featured listings** row (is_featured and approved only).
4. **Browse by area** tiles using real area data.
5. **Reviews marquee:** two rows of review cards scrolling in opposite directions (CSS keyframes, seamless loop by duplicating the list, pause on hover, edge fade masks). Data: approved, unflagged reviews with rating >= 4 and a comment, latest 20, joined with first name + last initial, college year, branch, listing name and area. Never expose phone or email. If fewer than 3 qualifying reviews exist, do not render the section. Duplicated cards are `aria-hidden`. Under reduced motion, show a static horizontally scrollable row. Never insert fake testimonials.
6. **Owner CTA:** "Own a PG or room? List it free".
7. **About page (`/about`):** hero ("Built by a student, for students"), founder section with photo (`next/image`, placeholder `/public/founder.jpg`), name, title, short bio, social links, all from a typed config object; mission cards; real stats; CTA. Proper metadata and OpenGraph.
8. **Legal and support pages:** Privacy Policy, Terms of Service, Contact, FAQ, Safety tips for renters. Include a clear statement that the platform lists properties but is not a party to rental agreements. (Mark the legal text as a draft that needs review by a qualified professional.)

## Performance

Home, About and legal pages are static or ISR (revalidate 300s). Hero image is the only `priority` image.

## Acceptance criteria

- Lighthouse mobile performance 90+, SEO 95+.
- Marquee works smoothly, pauses on hover, respects reduced motion, and hides when data is insufficient.
- No layout shift (CLS < 0.1).

---

# PART 6: LISTINGS BROWSE, SEARCH AND DETAIL

**Goal:** The core experience. Fast, filterable, shareable.
**Depends on:** Parts 2, 3, 5.

## 6.1 Listings page `/listings`

- Source: the `listings_with_stats` view.
- Card: thumbnail, type and gender badges, title, area, distance, price, top amenities, rating, verified/featured badges, save heart, available/unavailable state.
- Layout: 1 column mobile, 2 tablet, 3-4 desktop; skeleton loaders; **cursor-based pagination** (12 per page) with "Load more" or infinite scroll.
- Filters synced to URL query params (shareable and survives refresh): type, gender, price range, amenities, verified only, available only, area, distance. Sort: newest, price low/high, distance, rating, featured first.
- Mobile filters in a bottom sheet; desktop in a sidebar. Show active filter chips with clear-all.
- Text search with fuzzy matching (pg_trgm) on title/area/address, debounced 300ms with in-flight cancellation.
- Empty state with a helpful suggestion ("Try widening your budget").
- Cache the unfiltered first page and filtered queries with a short revalidate (60s) and cache tags; invalidate on listing changes.

## 6.2 Map view

- Toggle between list and map. Map is lazy-loaded only when opened. Pins for listings, a distinct marker for the campus, a preview card on pin click, marker clustering when zoomed out.
- Implement behind a `MapProvider` interface so the underlying library can be swapped.
- Restrict the Maps API key by domain; document quotas and budget alerts.

## 6.3 Listing detail `/listings/[id]`

- ISR (revalidate 60-120s) with `generateStaticParams` for recent/featured listings.
- Photo gallery with lightbox and swipe on mobile; details; amenities; house rules; map; distance and approximate travel time; rating summary and reviews list (paginated); similar listings; breadcrumbs.
- Contact block: **phone and WhatsApp are revealed only to logged-in users**. Logged-out visitors see "Log in to contact owner". Each contact action writes a `listing_events` row via RPC.
- Actions: save, share (Web Share API with copy-link fallback), report.
- Dynamic SEO: title, description, OpenGraph image, JSON-LD structured data.
- View count increments through the RPC, deduplicated per session, non-blocking.
- Unavailable listings display clearly and are excluded from search by default.

## Acceptance criteria

- Every filter works alone and in combination; URLs are shareable.
- A logged-out visitor can never get a phone number from the HTML, the API response, or network calls.
- `EXPLAIN ANALYZE` on the main listing query shows index usage; report before/after.
- Lighthouse mobile 90+ on both pages.

---

# PART 7: OWNER FLOW AND ADMIN PANEL

**Goal:** Owners can list and manage properties; admins can moderate everything.
**Depends on:** Parts 2, 4, 6.

## 7.1 Add/edit listing (multi-step form)

Steps: basics, location (map pin picker that fills lat/lng/address), pricing and rules, amenities, photos, contact and review.

- React Hook Form + Zod, shared schema between client and server. Server re-validates.
- Draft autosave. Submit sets status `pending`.
- Photos: up to 8, max 5 MB each, JPEG/PNG/WebP only; client-side resize and WebP compression (max ~1600px wide) plus a thumbnail; drag to reorder; delete; first photo is the cover. Random file names in the user's folder.
- Success page explaining the approval process and expected time.

## 7.2 Owner dashboard

- My listings with status chips, edit, delete, toggle available/unavailable, mark "Filled via platform" (writes to `move_in_confirmations` flow).
- Per-listing analytics from `listing_events`: views, saves, contact clicks, chats started, 7- and 30-day charts. Plain-language insights ("Listings with 5+ photos get more enquiries"). Only claim comparisons the data supports.
- Reviews received with reply form.
- Enquiries inbox link.
- Payments history and invoices.

## 7.3 Admin panel `/admin` (protected in middleware AND inside every route/action)

- Pending queue: preview listing, approve, reject with a required reason, request changes.
- Verify toggle (after a physical check), edit any listing, hide/unhide.
- Reports queue with listing context, actions (dismiss, hide listing, contact owner).
- Users list with search, role change (admin only), suspend.
- Reviews moderation (flagged reviews).
- Platform stats: listings by status, new users, enquiries, payments.
- Every admin action is written to an `admin_audit_log` table (who, what, when).
- Notifications and emails sent to owners on approve/reject.

## Acceptance criteria

- Owner A cannot view or edit Owner B's listing, even by guessing IDs (test both UI and API).
- A rejected listing is not publicly visible; an approved listing that is edited returns to pending.
- Non-admins get 403 on every admin route and action.

---

# PART 8: STUDENT ENGAGEMENT FEATURES

**Goal:** Features that bring students back.
**Depends on:** Parts 4, 6.

## Tasks

1. **Saved listings:** animated heart, optimistic UI, saved page with filters, remove, shows availability changes.
2. **Reviews:** star rating + comment, one per student per listing, edit own review, owner reply display, flag a review. Review form is allowed for logged-in students only. Average rating updates are reflected via the view and cache invalidation.
3. **Student profile:** edit details, avatar upload, my reviews, my saved, privacy settings, delete account.
4. **Roommate finder:** create/edit/deactivate a post; browse with filters (budget, area, year, gender preference); start a chat from a post. Posts auto-expire after 30 days.
5. **Saved searches and alerts:** save a filter combination and get a notification/email when a matching listing is approved (rate-limited, user can disable).
6. **Report listing:** reason dropdown + details; one report per user per listing.

## Acceptance criteria

- Duplicate review and duplicate save are blocked at the database level.
- A student can only edit or delete their own content (tested).

---

# PART 9: CHAT, NOTIFICATIONS AND EMAIL

**Goal:** Contact owners without exposing phone numbers.
**Depends on:** Parts 2, 4, 6.

## Tasks

1. **Chat:** conversation per (listing, student). Conversation list with last message and unread count; message thread with timestamps, delivery and read state; Supabase Realtime subscription per user (one channel, unsubscribe on unmount); optimistic send; paginated history.
2. **Safety:** rate limit message sending; basic length and content checks; block and report a conversation; admins can review reported conversations only.
3. **Notifications:** in-app bell with realtime updates, unread count, mark-all-read, notification page. Types: new message, listing approved/rejected, new review, saved-search match, payment success, featured expiring soon.
4. **Emails (Resend):** welcome, email verification, listing approved/rejected, new message (throttled to avoid spam), payment receipt, weekly digest (opt-in). Branded templates, plain-text fallback, unsubscribe link, domain verified with SPF/DKIM (document the DNS steps).
5. Notification creation happens only on the server (never inserted by clients).

## Acceptance criteria

- Two browsers (student and owner) can chat in real time.
- User C cannot read or subscribe to the chat between A and B (tested at API and Realtime level).
- No email contains secrets or a raw phone number.

---

# PART 9B: OPTIONAL AI SEARCH

**Goal:** Natural-language search ("boys PG under 6k with food near campus").
**Depends on:** Part 6. Build only after the core product is stable.

- A server-only API route sends the query to an LLM and returns **structured filters only** (type, gender, max price, amenities, area), validated by Zod against an allow-list. The model never touches the database directly and never returns SQL.
- Show the interpreted filters as editable chips so the user can correct them.
- Rate limit per user/IP; cache repeated queries; fall back to normal text search on any failure; set a hard monthly cost cap and log usage.
- API key is server-only.

---

# PART 10: PAYMENTS AND MONETIZATION

**Goal:** Take payments safely for featured listings and lay groundwork for lead/commission revenue.
**Depends on:** Parts 2, 7.

## 10.1 Featured listings (Razorpay)

- Plans defined server-side only (e.g. 30 and 90 days). **The price is never accepted from the client.**
- `POST /api/payments/create-order`: authenticate, verify the user owns the listing, create the Razorpay order, insert a `pending` payment via the admin client.
- Client opens Razorpay Checkout. The browser callback only shows a "processing" state. **It never activates a feature.**
- `POST /api/payments/webhook`: read the raw body, verify the HMAC signature, handle `payment.captured` and `payment.failed`, be **idempotent** (repeated webhooks do nothing), then mark paid, set `featured_until`, set `is_featured`, create a notification and a receipt email.
- Expiry handled by the pg_cron job; send an "expiring soon" notification 3 days before.
- Refund handling documented (manual from dashboard in v1; webhook updates status).
- Payments page for owners with receipts. Show GST-inclusive breakdown. Add a note in docs that GST/invoicing requirements must be confirmed with a qualified professional.
- Test mode and live mode keys controlled by environment, clearly documented.

## 10.2 Lead tracking foundation (for later commission)

- `listing_events` is already tracking views, saves, contact clicks, chats.
- Owner can mark a listing "Filled" and choose "Found through {{APP_NAME}}"; student gets a confirmation prompt; result stored in `move_in_confirmations`.
- Admin report: confirmed move-ins per month, per owner.
- **Do not implement automated commission charging yet.** Build the data capture and reporting only.

## Acceptance criteria

- Playwright test in Razorpay test mode: pay, webhook fires, listing becomes featured, receipt appears.
- Failed payment does not feature the listing. Replayed webhook does not double-extend.
- A user cannot create an order for someone else's listing, and cannot modify price or plan type to get a cheaper rate.
- No payment secret in any client bundle.

---

# PART 11: PERFORMANCE AND SCALE

**Goal:** Handle thousands of simultaneous visitors.
**Depends on:** Parts 5-10.

Follow this order and show evidence for each claim.

1. **Baseline:** record `next build` route table, Lighthouse (home, /listings, /listings/[id]), and a list of every Supabase query (flag `select('*')`, unbounded queries, N+1, duplicate fetches).
2. **Caching:** ISR/revalidate on public pages; tag-based cache with on-demand revalidation on approve/edit/delete/availability change/new review; never cache user-specific pages in a shared cache.
3. **Queries:** explicit column lists; keyset pagination; use `listings_with_stats`; verify indexes with `EXPLAIN ANALYZE`; make view-count writes cheap and non-blocking.
4. **Connections:** use the Supabase pooled connection string for any direct Postgres access; one Supabase client per request.
5. **Images and bundles:** `next/image` with `sizes`, thumbnails for cards, lazy-load the map and charts with `next/dynamic`, bundle analysis report (top 10 client bundles).
6. **Realtime:** subscribe only where needed, one channel per user, clean up on unmount.
7. **Abuse protection:** Upstash rate limits on login, signup, chat, search, report, payments, AI search (return 429 with Retry-After). Write `docs/CLOUDFLARE.md` explaining proxy, caching rules, bot protection.
8. **Load tests (`/loadtest`, k6):** browse, search/filter, detail view, and a logged-in flow. Ramps of 50, 200, 500, 1000 virtual users; thresholds p95 < 800 ms and errors < 1%. The scripts must **refuse to run against a production URL** unless an explicit flag is passed. Run only against staging. Document how to read Supabase Reports and Vercel analytics during a run.
9. **Final report:** before/after table for LCP, CLS, TBT, bundle size, DB queries per page.

## Acceptance criteria

- No unbounded queries remain. Every filtered column is indexed.
- Cache invalidation verified: approve a listing, change a price, mark unavailable, and the public page updates.
- Load test thresholds met on staging; list the first bottleneck found.

---

# PART 12: SECURITY HARDENING

**Goal:** Close common holes and prove it.
**Depends on:** Parts 2-10.

## Tasks

1. Security headers in `next.config`: CSP, `X-Frame-Options` / frame-ancestors, `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`. Verify the app still works (Maps, Razorpay Checkout, images, Supabase).
2. Secret hygiene: run gitleaks over history; grep built bundles for service role, Razorpay secret and webhook secret; enable GitHub secret scanning; document key rotation steps.
3. Re-audit every RLS policy against the matrix in Part 2.3; run the Supabase Security Advisor; fix all findings.
4. Authorization audit: for every API route and server action, confirm it checks identity AND ownership/role on the server. Produce a table of route, method, required role, ownership check, and test that covers it.
5. IDOR tests: as user A, attempt read/update/delete on user B's listings, messages, saved items, reviews, payments, notifications.
6. Input handling: Zod on all inputs, no `dangerouslySetInnerHTML`, sanitize any user-supplied rich text, safe URL handling for `next` redirects and external links (`rel="noopener noreferrer"`).
7. Uploads: type/size validation server-side, random names, per-user folders, storage policies tested.
8. Dependency scanning: `npm audit` in CI and Dependabot enabled.
9. Auth settings checklist for the Supabase dashboard: email confirmation on, password policy, redirect URL allowlist limited to real domains, OAuth redirect URIs.
10. Write `docs/SECURITY.md` with the threat model summary, what is protected and how, the incident response steps (rotate keys, revoke sessions), and a pre-launch checklist.

## Acceptance criteria

- All IDOR and RLS tests pass in CI.
- securityheaders.com style scan returns a strong grade.
- No secrets found in history or bundles.

---

# PART 13: TESTING

**Goal:** Automated confidence before every deploy.
**Depends on:** All web parts.

## Tasks

1. **Unit tests (Vitest):** distance calculation, price/format utilities, Zod schemas, filter-to-query builders, cache key generation.
2. **Integration tests:** database functions and RLS using two or more test users against a local or staging Supabase.
3. **E2E (Playwright):** signup/login, role redirects, search and filters (URL shareable), listing detail (phone hidden when logged out), add listing with photos, admin approval, save, review, chat between two browser contexts, notification, payment in Razorpay test mode, delete account.
4. **Responsive tests:** run key pages at 360, 390, 768, 1024 and 1440 widths; assert no horizontal overflow.
5. **Accessibility tests:** axe checks on main pages.
6. CI runs lint, typecheck, unit tests, and e2e on pull requests; e2e uses staging keys only and test data cleanup.
7. Write `docs/TESTING.md`: test accounts, how to run each suite, a manual QA checklist (auth, listings, detail, add listing, admin, saved/reviews, chat, notifications/email, payments, roommates), and edge cases (double submit, refresh mid-payment, offline, long text, Tamil text, emoji, no photos, expired session in another tab).

## Acceptance criteria

- CI green. Critical flows covered by at least one e2e test each.

---

# PART 14: MOBILE APP (EXPO)

**Goal:** A native app sharing the backend and brand.
**Depends on:** Parts 2-10 stable on web.

## Tasks

1. Expo project with Expo Router, NativeWind, shared types from `/shared`, same Supabase project. The app ships **only the anon key**. No service role or payment secrets.
2. Auth: email/password and Google sign-in; tokens in `expo-secure-store`; persistent session; onboarding on first launch.
3. Screens: home feed, search and filters (bottom sheet), listing detail (photo carousel, details, map, reviews), map screen with clustering and a "near me" button, saved, chat list and thread, notifications, profile and settings, roommate finder, report listing, owner screens (my listings, add/edit with camera/gallery upload, availability toggle, analytics summary).
4. Realtime chat and notifications; **Expo Push Notifications** for new messages and saved-search matches, with user preferences. Store push tokens in a protected table.
5. Pull-to-refresh, pagination, skeletons, offline and error states, haptic feedback, animated splash and tab bar, dark mode matching the web identity.
6. Deep links and universal links so shared web listing URLs open in the app.
7. Payments for featured listings: open the web checkout in an in-app browser or use Razorpay's React Native SDK; activation still happens only via the server webhook.
8. Build config: app icons, splash, versioning, EAS build profiles (development, preview, production), environment handling per profile.
9. Store readiness: privacy policy URL, data-safety answers, screenshots checklist, release notes.

## Acceptance criteria

- Runs on Android and iOS simulators and a real Android device.
- No secrets in the app bundle. Auth and chat work end to end. Deep links open the correct listing.

---

# PART 15: DEPLOYMENT, DOMAIN AND LAUNCH

**Goal:** Production setup and a safe launch.
**Depends on:** Parts 1-13 (mobile can follow).

## Tasks

1. Write `docs/DEPLOYMENT.md` with exact steps:
   - GitHub (private repo), branch protection on `main`, required CI checks.
   - Vercel project: environment variables for Production and Preview separately; preview deployments use **staging** Supabase; production uses **production** Supabase.
   - Custom domain: DNS records, HTTPS, www redirect; Cloudflare in front (proxy, caching rules, bot protection).
   - Supabase production: run migrations, upgrade to Pro, enable daily backups, set Auth Site URL and redirect allowlist, set OAuth credentials, configure the pooler, set up pg_cron.
   - Razorpay: KYC, switch to live keys, create the live webhook URL and secret.
   - Google Maps: API key restricted to the domain, quotas and budget alerts.
   - Resend: verify domain (SPF, DKIM, DMARC).
   - Sentry and uptime monitoring (alerts to my email/phone).
2. Add `sitemap.xml` (listing pages, paginated), `robots.txt`, canonical URLs, OpenGraph defaults.
3. Add a database backup and restore drill (document `pg_dump` procedure and test a restore into staging).
4. Rollback plan: how to promote a previous Vercel deployment; migration rollback strategy.
5. **Go-live checklist** (in the doc): production smoke test on the real domain, one small live payment then refund, email deliverability test, mobile Lighthouse, check Sentry for errors, 2FA enabled on GitHub, Vercel, Supabase, Razorpay, registrar and email.
6. **Launch plan:** soft launch with about 20 trusted users, fix issues for a week, then public launch before the admission/move-in season. Provide a seeding guide for adding real, verified listings (owner consent, real photos, accurate prices).

## Acceptance criteria

- Fresh clone plus the documented steps reproduces a working production deployment.
- The go-live checklist is complete and every item has a verification method.

---

# PART 16: FINAL REVIEW

Ask the agent to produce, in `/docs/FINAL_REVIEW.md`:

1. Feature checklist against Parts 3-10 with status.
2. Open risks and known limitations.
3. Security checklist result.
4. Performance before/after numbers.
5. Cost estimate at 500, 2,000 and 10,000 monthly users (Supabase, Vercel, Maps, Resend, Razorpay fees), clearly labeled as estimates with assumptions.
6. A prioritized backlog for version 2 (automated commission, paid verification visits, more colleges, iOS release).

**Definition of done for the whole project:**

- A student can find a place, view it on a map, save it, chat with the owner and review it, on web and app.
- An owner can list a property with photos, get it approved, manage it, see lead analytics and feature it with payment.
- An admin can moderate everything from one panel with an audit log.
- RLS verified, no secrets exposed, load tests pass on staging, Lighthouse mobile 90+, and the production deployment is documented and repeatable.
