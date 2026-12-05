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
   - Enable email/password.
   - Enable Google OAuth and add a **staging-only** OAuth client.
   - Set **Site URL** to `http://localhost:3000` and the first preview domain.
   - Add redirect URLs for `http://localhost:3000/auth/callback` and `https://*-<team>.vercel.app/auth/callback`. Do not add production URLs.
5. [ ] Authentication → Email: use the built-in mailer for staging; it is rate-limited and must not be used for production traffic.
6. [x] Create storage buckets only through migrations, not by hand.
7. [x] Apply all migrations. The CLI was not installed, so the Management API runner was used:

   ```bash
   node scripts/db-query.mjs --file supabase/migrations/<file>.sql
   ```

8. [x] Run `supabase/seed/demo.sql`. Demo rows are labelled with `is_demo = true` and a `[DEMO]` title prefix.
9. [ ] Enable daily backups if the plan allows, even in staging — losing test data mid-sprint is painful.

## Verification

- [x] All migrations apply cleanly from an empty project (applied in order through the API runner).
- [ ] `supabase gen types` produces a file without errors (CLI not installed yet).
- [ ] Auth callback lands on `/auth/callback` and then the requested page (Part 4).
- [x] Storage uploads work only in a folder named after the user's ID; public URLs serve the file.
- [x] Anonymous REST requests return no rows from private tables.
- [ ] No production key is present in the staging `.env.local`.

## Safety rules

- Staging keys never go into production, and production keys never go here.
- Test accounts and demo listings may be wiped at any time.
- Rate limits can be relaxed in staging, but not disabled.
- Payments always use Razorpay **test mode** keys.
- Do not send real email to students from staging.
- Demo data must never be copied into production.
