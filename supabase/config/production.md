# Production Supabase environment

**Purpose:** the live Roomi domain only. No preview deploys, no local development, no demo seed.
**Project name:** `roomi-production`
**Suggested region:** Mumbai (`ap-south-1`).

## Checklist

1. Create the production project **after** staging has passed its checks. Use a separate database password from staging.
2. Keep credentials in a shared password manager. Enable MFA on the Supabase account.
3. Upgrade to a paid plan before launch to allow daily backups. Verify a restore into staging before opening to the public.
4. Copy only the public URL and anon/publishable key into the Vercel **Production** environment. Store the service role key only in Vercel and the server environment; never in preview scope.
5. Authentication:
   - Email confirmation **on**.
   - Password policy: minimum 8 characters, require letters and numbers (matches the shared schema).
   - Enable **Prevent use of leaked passwords** (Pro plan and above). This clears the `auth_leaked_password_protection` advisor warning.
   - Site URL: `https://roomi.app`
   - Redirect allowlist: `https://roomi.app/auth/callback` and `https://www.roomi.app/auth/callback` only.
   - Google OAuth client limited to the production domain.
6. Storage: public read for listing photos and avatars; write restricted to the user's own folder (policies in Part 2).
7. pg_cron enabled; jobs for featured expiry and saved-search matching created by migration.
8. Realtime enabled **only** for `messages` and `notifications`.
9. Apply migrations through the release process. Never run ad-hoc SQL from a phone or the dashboard.
10. Turn on the Supabase Security Advisor and resolve every finding before launch.

## Prohibited

- Running `supabase/seed/demo.sql` or any demo data.
- Using production keys locally, in CI, or in preview deployments.
- Manually creating tables that are not in a migration file.
- Sharing the service role key with the mobile app or browser.

## Verification

- [ ] Production auth emails deliver to a real inbox (SPF/DKIM checked in Part 15).
- [ ] `robots.txt` and sitemap point to the production domain.
- [ ] Backups are enabled and a restore was tested.
- [ ] Security Advisor shows zero warnings.
- [ ] Production anon key cannot read any private table (verified with curl in Part 2).
