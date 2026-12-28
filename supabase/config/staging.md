# Staging Supabase environment

**Purpose:** development, preview deployments, Playwright E2E and k6 load tests.
**Project name:** `roomi-staging`
**Project ref:** `amnkynsbacoyjfzqzbgs`
**Region:** Mumbai (`ap-south-1`), closest to the launch area.

## Applied state (2026-12-05)

- All nine Part 2 migrations applied in order through the Management API runner; migrations are recorded in `supabase_migrations.schema_migrations`.
- Security Advisor: zero database, RLS, storage and function lints. The only remaining lint is `auth_leaked_password_protection`, a Pro-plan feature that cannot be enabled on this project tier; enable it when staging moves to Pro (see `production.md`).
- RLS integration suite: 12/12 passing (`npm run test:rls`).
- Demo seed loaded: one demo owner plus 12 `[DEMO]` listings.
- Storage buckets `listing-photos` (5 MB) and `avatars` (2 MB) created by migration with JPEG/PNG/WebP limits.
- Realtime publication contains only `messages` and `notifications`.
- Hourly pg_cron job `roomi-clear-expired-features` is active.

## Applied state — Part 4 (2026-12-21/22)

- Migration `20261221090000_auth_onboarding.sql` applied through the API runner and recorded in
  `supabase_migrations.schema_migrations`: adds owner onboarding columns (`business_name`,
  `property_area`, `property_count`) and the service-role-only
  `public.apply_signup_role_request(p_user_id uuid, p_requested_role public.user_role)` function
  (student → owner within 30 minutes of profile creation; rejects `admin`; ACL `postgres` /
  `service_role` only).
- Migration `20261222120000_owner_onboarding_grants.sql` applied and recorded: adds the
  column-level `UPDATE` grant for `business_name`, `property_area` and `property_count` on
  `public.profiles` to `authenticated` (the original grant predated those Part 4 columns, which
  made owner onboarding fail with `42501`).
- Active launch college: **SRM Institute of Science and Technology, Ramapuram Campus**, Chennai.
- Auth configuration observed on staging:
  - `site_url = http://localhost:3000`, `uri_allow_list = ""` (empty)
  - Email confirmation on (`mailer_autoconfirm = false`), password minimum 6, OTP expiry 3600 s
  - Built-in mailer rate limit `rate_limit_email_sent = 2` per hour
  - Google provider enabled and verified (OAuth client configured in the Supabase dashboard; no app
    environment variables)
- The Management API rejects `PATCH /v1/projects/{ref}/config/auth` with 403
  `auth_config_write`, so the redirect allowlist, mailer limit and leaked-password protection
  cannot be changed from here. The app redirects every email/OAuth `redirectTo` to the Site URL
  root and middleware forwards callbacks to `/auth/callback` / `/auth/confirm`; see
  [`docs/AUTH_SETUP.md`](../docs/AUTH_SETUP.md).
- Backend and UI complete: signup/login/forgot/reset/verify-email pages and server actions,
  Google OAuth start + callback, protected `(app)` route group (`/dashboard`, `/saved`, `/chat`,
  `/profile`, `/add-listing`, `/admin`; replaced by the role route groups in Part 5 with `/dashboard`,
  `/saved`, `/chat`, `/profile`, `/add-listing` kept as role-aware aliases), `/onboarding`,
  profile-owned account settings (change password, delete account with cascade + storage cleanup),
  middleware role gates and reusable `requireUser()` / `requireRole()`.
- Tests: 56 Vitest unit tests pass; Playwright auth/roles suite passes (see `docs/AUTH_SETUP.md`
  §10 for the staging email-cap fallback used by the signup test).
- Documentation: `docs/AUTH_SETUP.md`, `docs/ACCOUNT_DELETION.md`, rewritten Terracotta
  `docs/DESIGN.md`.

## Applied state — Part 5 role dashboards (2026-12-22/24)

- Migrations applied in order through the Management API runner and recorded in
  `supabase_migrations.schema_migrations`:
  - `20261222130000_dashboard_listing_events.sql` — students can read their own
    `listing_events` rows (recently viewed).
  - `20261222140000_role_dashboards.sql` — listing bed/vacancy tracking (`total_beds`,
    `vacant_beds`, `filled_via_platform`, `surroundings` with range/limit constraints),
    saved-listing `price_at_save` snapshot trigger, profile `notification_preferences` and
    `id_verification_status` / `verification_requested_at`, `enquiries`, `saved_searches` and
    `support_requests` tables with RLS, reviewer insert/delete and owner review-report policies,
    own-view delete on `listing_events`, `reports.review_id` + reviewer report uniqueness, and
    RPCs `log_listing_contact`, `owner_listing_analytics`, `request_owner_verification`.
  - `20261222150000_dashboard_helpers.sql` — `log_listing_view` with 10-minute dedupe.
  - `20261222160000_saved_search_matches.sql` — `saved_search_match` trigger on approved and
    available listings with per-listing dedupe and the student `matches` preference.
- Fixes re-applied through the API runner after the expanded RLS suite caught two runtime bugs:
  - `notify_saved_search_matches` compares `new.gender::text = ss.gender` (enum vs text).
  - `guard_enquiry_update` lets the `log_listing_contact` RPC refresh `source` on an existing
    enquiry via a transaction-local `roomi.internal_enquiry_update` flag; direct client edits of
    enquiry identity/source fields still return `42501`.
- Role dashboards are live at `/student/*`, `/owner/*`, `/admin/*` with separate layouts,
  navigation, loading/error shells and data queries. Middleware reads the role from
  `public.profiles` (never client metadata) and rewrites cross-role URLs to the internal
  `/forbidden` page with **HTTP 403** (via `experimental.authInterrupts` / `forbidden()`) while
  keeping the requested address; `requireRole()` re-checks every page, server action and API.
  Legacy `/dashboard`, `/saved`, `/chat`, `/profile` and `/add-listing` resolve to the signed-in
  role's home or equivalent screen.
- RLS integration suite: **22/22 passing** (`npm run test:rls`), adding owner-A/owner-B isolation,
  saved searches + match notifications (preference + dedupe), saved price snapshots, contact
  enquiry RPC/status rules, analytics RPC validation/isolation, recent-view dedupe/delete,
  support requests, owner verification, listing capacity/featured tamper guards, and
  contact-gated reviews + owner review reports/cascade.
- Unit tests: **77/77 passing** (`npm run test`). `npm run lint`, `npm run typecheck` and
  `npm run build` pass.
- Playwright (`npm run test:e2e`): 21 passed, 1 skipped (Google-provider-disabled case), covering
  auth, role 403 boundaries and nav exclusivity, role dashboards at 360/768/1440 px with no
  horizontal scroll, student save + compare flow, and owner add listing → pending → mark filled.
  Re-run in full after the 2026-12-25 changes: 21 passed, 1 skipped.

## Applied state — 2026-12-25 (listing visibility + password flows)

- **Staging data:** all 12 `[DEMO]` rows were deleted from `public.listings`. The only listing
  is the owner-submitted, admin-approved PG at Ramapuram ("Single room 5 min away froms rm
  college", ₹9,000/month, 10/10 beds vacant, boys). Its placeholder coordinates `(8, 78)` —
  which produced `distance_km = 608.29` and hid it from distance filters — were corrected to
  `(13.0373, 80.1794)` near the campus, so the trigger recomputed `distance_km = 0.40`.
- **Migration `20261225090000_refresh_listings_with_stats.sql`** applied through the API runner
  and recorded in `supabase_migrations.schema_migrations`: recreates the `listings_with_stats`
  view. The original view used `l.*` when created and therefore never exposed `total_beds`,
  `vacant_beds`, `filled_via_platform` or `surroundings` added later; it is now listed
  explicitly with `security_invoker = true` and anon/authenticated `SELECT` grants.
- **Scout (`/scout`) is live:** the page queries approved, available, non-demo listings with
  `vacant_beds > 0` from `listings_with_stats`, passing real cards to `ScoutExplorer` (property
  type filter PG/Room/Flat, cards link to `/listings/[id]`, "New" when a room has no reviews).
  Demo copy was removed; `DEMO_LISTINGS` is no longer imported by Scout (only the static home
  preview `FEATURED_LISTINGS` remains).
- **Student feed:** area suggestions, search, saved-search matches, recommended rooms and the
  fresh-rooms fallback all filter `is_demo = false`; the fallback limit is 6 instead of 3.
  Fresh live rooms now render directly below the search panel (ahead of empty recently-viewed
  and alerts blocks), and searching a property type or gender word (`PG`, `Boys`, etc.) matches
  the listing's `type`/`gender` columns as well as title/area/description. The shared footer no
  longer says preview listings are demo data; it now says every listing is reviewed before it
  goes live. Public listing detail also requires `is_demo = false`. Verified with the student
  account (`gojob340@gmail.com`): `/student` and `/scout` list the approved room and no `[DEMO]`
  rows; `/student?q=PG`, `?q=boys`, `?q=Ramapuram` and `?q=single+room` each return the room.
- **Password flows split correctly:** forgot password uses the emailed one-time code:
  `/forgot-password` → `/forgot-password/verify` → `/reset-password` (`forgotPasswordAction`,
  `verifyResetCodeAction` with `verifyOtp({ type: 'recovery' })`, `resetPasswordAction`). The
  signed-in profile "Change password" panel is separate and direct: `ChangePasswordForm` asks for
  the current password (email/password accounts) plus new password and confirmation, and
  `changePasswordAction` verifies the current password with `signInWithPassword`, updates via
  `updateUser({ password })`, signs out other sessions and shows a success message on the profile
  page — no email code is sent for a signed-in change. Google-only accounts can set a password
  without a current-password field. Playwright covers both paths: profile change (including a
  wrong current password) + delete account, and forgot password via the emailed code.
- **Listing coordinates are now global:** the owner listing form and `listingDraftSchema` no
  longer enforce an India-only range (old 6–38 latitude / 68–98 longitude); any valid latitude
  (−90…90) and longitude (−180…180) is accepted, and Google Maps links outside India parse too.
  Value hints read "Between -90 and 90." / "Between -180 and 180." The database checks already
  allowed worldwide bounds.
- **CAPTCHA on email-sending auth actions:** Cloudflare Turnstile widget added to signup, forgot
  password and resend-verification forms (including the resend link on `/forgot-password/verify`);
  `verifyCaptcha` checks the token server-side before rate limits or Supabase calls. Keys are blank
  in `web/.env.local` for now, so local flows behave as before. Add
  `NEXT_PUBLIC_TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY` (Cloudflare Turnstile) to activate.
- **Pending Supabase Dashboard step (cannot be done via API — 403 `auth_config_write`):**
  the Reset Password email template still only has `{{ .ConfirmationURL }}`, and the built-in
  mailer is capped at 2 emails/hour. To receive usable codes for the forgot-password flow, update
  **Authentication → Email Templates → Reset Password** to include `{{ .Token }}` and raise
  **Authentication → Rate Limits → Emails per hour** (steps and HTML in `docs/AUTH_SETUP.md` §5).

## Checklist

1. [x] Create a separate organisation for Roomi if possible.
2. [x] Create a project named `roomi-staging` with a unique database password stored in a password manager.
3. [x] Copy the project URL and anon/publishable key into `web/.env.local`:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://<staging-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<staging anon or publishable key>
   SUPABASE_SERVICE_ROLE_KEY=<staging service role key>
   SUPABASE_ACCESS_TOKEN=<management API token, server-only>
   ```

4. [ ] Authentication → Providers:
   - [x] Enable email/password (confirmation on).
   - [x] Enable Google OAuth with a **staging-only** OAuth client (verified end to end from `/login`).
   - [x] Set **Site URL** to `http://localhost:3000`.
   - [ ] Add redirect URLs for `http://localhost:3000/auth/callback` and `https://*-<team>.vercel.app/auth/callback`. Do not add production URLs. *(Blocked: API returns 403 `auth_config_write`; the Site URL root forwarding workaround in `web/src/lib/supabase/middleware.ts` keeps staging working in the meantime — see `docs/AUTH_SETUP.md`.)*
5. [x] Authentication → Email: built-in mailer in use for staging (capped at 2 emails/hour); not for production traffic. Custom SMTP (e.g. Resend) is required before launch.
6. [x] Create storage buckets only through migrations, not by hand.
7. [x] Apply all migrations. The CLI was not installed, so the Management API runner was used:

   ```bash
   node scripts/db-query.mjs --file supabase/migrations/<file>.sql
   ```

8. [x] Run `supabase/seed/demo.sql`. Demo rows are labelled with `is_demo = true` and a `[DEMO]` title prefix.
9. [ ] Enable daily backups if the plan allows, even in staging — losing test data mid-sprint is painful.

## Verification

- [x] All migrations apply cleanly from an empty project (applied in order through the API runner), including Part 4 `20261221090000_auth_onboarding.sql` and `20261222120000_owner_onboarding_grants.sql`.
- [ ] `supabase gen types` produces a file without errors (CLI not installed yet).
- [x] Auth callback lands on `/auth/callback` and then the requested page (Google OAuth enabled and verified; email confirmation covered by Playwright).
- [x] Email verification links land on `/auth/confirm` → `/onboarding` (Part 4; covered by Playwright via `token_hash`).
- [x] Protected routes redirect signed-out visitors to `/login?next=…`; role gates return HTTP 403
  for cross-role URLs and APIs (Playwright, RLS suite).
- [x] Account settings: change password via emailed one-time code (signs out other sessions) and delete account with typed confirmation and storage cleanup (Playwright); database cascade rules verified from `pg_constraint` (see `docs/ACCOUNT_DELETION.md`). Real code delivery needs the Dashboard Reset Password template + rate limit update described above.
- [x] Storage uploads work only in a folder named after the user's ID; public URLs serve the file.
- [x] Anonymous REST requests return no rows from private tables.
- [x] Students cannot self-elevate via direct REST/RPC calls or `user_metadata` (Playwright).
- [x] All sixteen migrations — the nine Part 2 migrations plus the seven Part 4–6 additions through `20261225090000_refresh_listings_with_stats.sql` — applied through the API runner (`supabase_migrations.schema_migrations` holds 16 rows); latest re-applications of `20261222140000` and `20261222160000` after the enum-cast and enquiry-source fixes succeeded.
- [x] Role dashboards verified at 360/768/1440 px with no horizontal overflow; legacy aliases resolve to role homes; cross-role URLs keep the requested path and render the 403 page (Playwright).
- [x] RLS suite 22/22 passes, including owner-A/owner-B isolation, saved-search match trigger, enquiry contact RPC, owner analytics RPC, recent-view dedupe, support/verification requests, reviews and owner review reports.
- [ ] No production key is present in the staging `.env.local` (spot-check before sharing).

## Safety rules

- Staging keys never go into production, and production keys never go here.
- Test accounts and demo listings may be wiped at any time.
- Rate limits can be relaxed in staging, but not disabled.
- Payments always use Razorpay **test mode** keys.
- Do not send real email to students from staging.
- Demo data must never be copied into production.
