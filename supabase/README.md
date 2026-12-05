# Supabase

This directory owns everything that runs inside Supabase: schema migrations, demo seed data, edge functions and database tests.

```text
supabase/
  config/          environment-specific setup notes (staging, production)
  functions/       edge functions (added when needed)
  migrations/      ordered SQL migration files
  seed/            demo data only — never run in production
  tests/           RLS integration suite against a live project
```

## Current state (Part 2)

- Nine migrations `20261205090000`–`20261205090800` applied to staging.
- Supabase Security Advisor reports **zero lints**.
- The RLS suite passes **12/12** scenarios through the real REST API.
- Staging has one disposable demo owner and 12 `[DEMO]` listings across Ramapuram, Porur, Mugalivakkam, Valasaravakkam, Manapakkam and Kattupakkam.

## Two environments, no shortcuts

| Environment | Supabase project   | Used by                                                    |
| ----------- | ------------------ | ---------------------------------------------------------- |
| Staging     | `roomi-staging`    | local development, preview deployments, E2E and load tests |
| Production  | `roomi-production` | the live domain only                                       |

Rules:

1. **Never share keys or data between environments.** A preview deploy must never point at production.
2. **Never run `supabase/seed/demo.sql` against production.** Production listings are added by real owners and approved by an admin.
3. **Migrations are append-only.** Once applied anywhere shared, a migration file is not edited. Fix mistakes with a new, higher-numbered migration.
4. **Every migration must apply cleanly on a fresh project** and be safe to apply to an environment that is one migration behind.
5. Database changes happen through files in `migrations/`, not by clicking around the dashboard. The dashboard is only for inspecting and emergency recovery.

## Migration map

| Version          | File                         | Contents                                                                 |
| ---------------- | ---------------------------- | ------------------------------------------------------------------------ |
| `20261205090000` | `extensions_and_enums.sql`   | `pg_trgm`, `app` schema, every enum type                                 |
| `20261205090100` | `tables.sql`                 | tables, checks, foreign keys, indexes and `app.profile_public`           |
| `20261205090200` | `functions_and_triggers.sql` | helpers, guards, signup/updated_at triggers, server-only RPCs            |
| `20261205090300` | `views.sql`                  | `public_profiles`, `listings_with_stats`                                 |
| `20261205090400` | `rls_policies.sql`           | RLS on every table, explicit policies, API grants and column privileges  |
| `20261205090500` | `storage_realtime_cron.sql`  | `listing-photos` and `avatars`, realtime tables, hourly feature expiry   |
| `20261205090600` | `security_hardening.sql`     | revokes client access to the default `rls_auto_enable()` helper          |
| `20261205090700` | `service_role_grants.sql`    | explicit server-role table and sequence grants for new Supabase projects |
| `20261205090800` | `college_seed.sql`           | launch college row with sourced coordinates                              |

The `app` schema is internal. It is not exposed through the Data API; only the `public.public_profiles` view is granted.

## Applying migrations

With the Supabase CLI installed and the project linked:

```bash
supabase link --project-ref <staging-project-ref>
supabase db push
```

When Docker and the CLI are unavailable, the repository includes a Management API runner:

```bash
node scripts/db-query.mjs --file supabase/migrations/20261205090000_extensions_and_enums.sql
```

Apply files in numeric order. The runner reads `SUPABASE_ACCESS_TOKEN`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` from `web/.env.local`; never print or commit that file. File mode wraps the whole migration in a transaction, so a failure rolls the file back.

## Demo seed (staging only)

```bash
node scripts/db-query.mjs --file supabase/seed/demo.sql
```

The seed is idempotent: it removes the previous demo owner and every `is_demo` listing, then reinserts them. Every listing has `is_demo = true` and a `[DEMO]` title prefix. It refuses to run when the database setting `roomi.environment` is `production`:

```sql
alter database postgres set roomi.environment = 'production';
```

## RLS integration tests

```bash
npm run test:rls
```

These tests use the live staging project and are intentionally excluded from `npm test` so the unit suite still runs with no keys. The suite creates four disposable users (owner, two students and an admin), exercises the API as each one, and deletes them afterwards. It covers:

- profile privacy, column grants and role escalation;
- the safe `public_profiles` projection;
- draft visibility, cross-user edits and self-approval;
- protected verification, promotion and view-count fields;
- saved-listing isolation and owner spoofing;
- conversation and message isolation, including read receipts;
- payment visibility and client write denial;
- automatic hiding after three pending reports;
- analytics writes through server-only RPCs;
- admin overrides and last-admin protection;
- anonymous REST access to every private table;
- storage folder ownership and public bucket URLs.

## Verification

```bash
# Security Advisor: expect { "lints": [] }
node scripts/db-query.mjs --advisors

# Anonymous access is also covered by `npm run test:rls`.
```

## Local development with the CLI

Local Supabase via Docker is optional. Use it for fast schema resets once Part 3 needs iterating:

```bash
supabase start
supabase db reset
supabase gen types typescript --linked > ../web/src/types/database.ts
```

## Environment setup

- [Staging setup](config/staging.md)
- [Production setup](config/production.md)

Do not create a `.env` file inside this directory. The web app reads its configuration from `web/.env.local`; the CLI uses its own linked project state.
