# Supabase

This directory owns everything that runs inside Supabase: schema migrations, demo seed data, edge functions and database tests.

```text
supabase/
  config/          environment-specific setup notes (staging, production)
  functions/       edge functions (added when needed)
  migrations/      ordered, re-runnable SQL migration files
  seed/            demo data only — never run in production
  tests/           RLS and database tests (Part 2)
```

## Two environments, no shortcuts

| Environment | Supabase project   | Used by                                                    |
| ----------- | ------------------ | ---------------------------------------------------------- |
| Staging     | `roomi-staging`    | local development, preview deployments, E2E and load tests |
| Production  | `roomi-production` | the live domain only                                       |

Rules:

1. **Never share keys or data between environments.** A preview deploy must never point at production.
2. **Never run `supabase/seed/demo.sql` against production.** Production listings are added by real owners and approved by an admin.
3. **Migrations are append-only.** Once applied anywhere shared, a migration file is not edited. Fix mistakes with a new, higher-numbered migration.
4. **Every migration must be re-runnable** on a fresh project and safe to apply to an environment that is one migration behind.
5. Database changes happen through files in `migrations/`, not by clicking around the dashboard. The dashboard is only for inspecting and emergency recovery.

## Local workflow (once a project exists)

```bash
# Install the Supabase CLI (one-time)
npm install --global supabase

# Authenticate and link the staging project
supabase login
supabase link --project-ref <staging-project-ref>

# Create a new migration
supabase migration new <descriptive_name>

# Apply to the linked environment
supabase db push

# Regenerate TypeScript types after schema changes
supabase gen types typescript --linked > ../web/src/types/database.ts
```

Local Supabase via Docker is optional, but recommended once Part 2 starts:

```bash
supabase start
supabase db reset
```

## Environment setup

- [Staging setup](config/staging.md)
- [Production setup](config/production.md)

Do not create a `.env` file inside this directory. The web app reads its configuration from `web/.env.local`; the CLI uses its own linked project state.
