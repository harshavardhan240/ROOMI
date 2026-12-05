# Roomi

Student housing for India, starting around **SRM Ramapuram, Chennai**. Roomi helps students find PGs, rooms and flats with real photos, clear prices and direct owner contact — without brokers or WhatsApp group guesswork.

The product is built so colleges and cities are **data**, not code. Adding a campus should not require a redesign.

## Status

This repository is in active build. **Parts 1 and 2 — project setup and the secure database — are complete.** The landing page is a placeholder; listings, auth, chat and payments arrive in later parts.

## Repository layout

```text
/web            Next.js app (App Router, TypeScript, Tailwind, src/)
/mobile         Expo app (scaffolded in Part 14)
/shared         Types, constants and Zod schemas shared by web and mobile
/supabase       Migrations, seed and edge functions
/loadtest       k6 scripts (Part 11)
/docs           Product, design, security and deployment docs
```

## Stack

| Area          | Choice                                                                          |
| ------------- | ------------------------------------------------------------------------------- |
| Web           | Next.js 16.5 (App Router, `src/proxy.ts`), React 19, TypeScript, Tailwind CSS 4 |
| Backend       | Supabase (Postgres, Auth, Storage, Realtime)                                    |
| Validation    | Zod, shared between client and server                                           |
| Mobile        | React Native + Expo (Part 14)                                                   |
| Maps          | Google Maps JS API behind a provider interface                                  |
| Payments      | Razorpay (featured listings only)                                               |
| Email         | Resend                                                                          |
| Monitoring    | Sentry + Vercel Analytics                                                       |
| Rate limiting | Upstash Redis                                                                   |

## Requirements

- Node.js **20.9+** (22 LTS recommended)
- npm 10+
- Git

## Getting started

```bash
# 1. Install all workspaces
npm install

# 2. Create your local environment file
#    Windows PowerShell:
Copy-Item web/.env.example web/.env.local
#    macOS/Linux:
# cp web/.env.example web/.env.local

# 3. Start the web app
npm run dev
```

Open <http://localhost:3000>.

The app boots **without any keys**. Supabase-dependent features stay disabled until `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set. A clear error is thrown if a feature tries to use an unconfigured client.

### Supabase setup

Two separate Supabase projects are required — one staging, one production. Never share keys or data between them. Follow:

- [`supabase/README.md`](supabase/README.md)
- [`supabase/config/staging.md`](supabase/config/staging.md)
- [`supabase/config/production.md`](supabase/config/production.md)

Put real keys in `web/.env.local` only. The file is git-ignored.

## Scripts

Run from the repository root:

| Command                | What it does                            |
| ---------------------- | --------------------------------------- |
| `npm run dev`          | Start the Next.js dev server            |
| `npm run build`        | Production build of the web app         |
| `npm run start`        | Serve the production build              |
| `npm run lint`         | ESLint with zero warnings allowed       |
| `npm run typecheck`    | Strict TypeScript across web and shared |
| `npm test`             | Vitest unit tests                       |
| `npm run test:rls`     | RLS integration suite (live staging)    |
| `npm run format`       | Prettier write                          |
| `npm run format:check` | Prettier check (CI-friendly)            |

Inside `/web`, the same `lint`, `typecheck`, `test` and `build` scripts work.

## Environment and secrets

- Every variable is documented in [`web/.env.example`](web/.env.example).
- Only `NEXT_PUBLIC_*` values reach the browser. Everything else is server-only.
- `src/lib/supabase/admin.ts` imports `server-only`; importing it from a Client Component fails the build. This is intentional and tested.
- Never paste production keys into chat, issues or commits.
- The Supabase service role key, Razorpay secrets, Resend key, Upstash token and Sentry auth token are server-only.

## Quality gates

GitHub Actions runs on every push and pull request:

1. `npm ci`
2. `npm run lint`
3. `npm run typecheck`
4. `npm test`
5. `npm run build`

## Product rules worth knowing

- Server Components by default; Client Components only for interactivity.
- Authorization is enforced on the server and in RLS, never from the UI.
- Next.js 16 renamed the middleware convention to `proxy.ts`. The session refresh lives in `web/src/proxy.ts`; route protection and role checks are added in Part 4.
- Every protected page and action will use a server-side user/role check (Part 4).
- No fake listings, reviews or testimonials in production code paths. Demo data lives only in `supabase/seed` and is labelled.
- Phone numbers are hidden from logged-out visitors; contact actions are tracked as leads.

## Documentation

- [`docs/README.md`](docs/README.md) — documentation index
- [`supabase/README.md`](supabase/README.md) — database workflow and environments

## License

Private and unlicensed. All rights reserved.
