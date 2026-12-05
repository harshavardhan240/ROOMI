# Staging Supabase environment

**Purpose:** development, preview deployments, Playwright E2E and k6 load tests.
**Project name:** `roomi-staging`
**Suggested region:** Mumbai (`ap-south-1`), closest to the launch area.

## Checklist

1. Create a Supabase account and a **separate organisation** for Roomi if possible.
2. Create a project named `roomi-staging`. Use a long, unique database password and store it in a password manager.
3. Copy the project URL and anon/publishable key into `web/.env.local`:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://<staging-ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<staging anon or publishable key>
   SUPABASE_SERVICE_ROLE_KEY=<staging service role key>
   ```

4. Authentication → Providers:
   - Enable email/password.
   - Enable Google OAuth and add a **staging-only** OAuth client.
   - Set **Site URL** to `http://localhost:3000` and the first preview domain.
   - Add redirect URLs for `http://localhost:3000/auth/callback` and `https://*-<team>.vercel.app/auth/callback`. Do not add production URLs.
5. Authentication → Email: use the built-in mailer for staging; it is rate-limited and must not be used for production traffic.
6. Create storage buckets only through migrations (Part 2), not by hand.
7. Link the CLI to this project. Apply migrations with `supabase db push`.
8. Run `supabase/seed/demo.sql` only after Part 2 creates it. Demo rows must be labelled.
9. Enable daily backups if the plan allows, even in staging — losing test data mid-sprint is painful.

## Safety rules

- Staging keys never go into production, and production keys never go here.
- Test accounts and demo listings may be wiped at any time.
- Rate limits can be relaxed in staging, but not disabled.
- Payments always use Razorpay **test mode** keys.
- Do not send real email to students from staging.

## Verification

- [ ] `supabase db push` applies cleanly from an empty project.
- [ ] `supabase gen types` produces a file without errors.
- [ ] Auth callback lands on `/auth/callback` and then the requested page.
- [ ] Storage uploads work in a folder named after the user's ID.
- [ ] No production key is present in the staging `.env.local`.
