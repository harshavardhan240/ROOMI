# Authentication and roles — setup and operations

Part 4 wires real Supabase Auth (email + password and Google OAuth), role-based access
control, onboarding and account settings into the web app. This document covers how it fits
together, what must be configured in Supabase and what is known to be blocked on staging.

Related files:

- [`web/src/actions/auth.ts`](../web/src/actions/auth.ts) — server actions for signup, login, password
  recovery (one-time email code), direct signed-in password change, verification resend, Google
  start, onboarding, account deletion and sign-out.
- [`web/src/lib/supabase/middleware.ts`](../web/src/lib/supabase/middleware.ts) — session refresh,
  protected-route redirects and role gates. Called from [`web/src/proxy.ts`](../web/src/proxy.ts).
- [`web/src/lib/auth/`](../web/src/lib/auth) — `session.ts` (`getViewer`, `requireUser`,
  `requireRole`), `redirect.ts` (`safeNextPath`, route predicates), `profile.ts`
  (`isOnboardingComplete`), `constants.ts`, `types.ts`, `rate-limit.ts`.
- [`web/src/lib/rate-limit.ts`](../web/src/lib/rate-limit.ts) — Upstash/in-memory fixed-window
  limiter.
- [`web/src/app/auth/callback/route.ts`](../web/src/app/auth/callback/route.ts) and
  [`web/src/app/auth/confirm/route.ts`](../web/src/app/auth/confirm/route.ts) — OAuth and email
  link handlers.
- [`web/src/lib/supabase/middleware.ts`](../web/src/lib/supabase/middleware.ts) — also performs the
  Site URL root forwarding described below.
- [`supabase/migrations/20261221090000_auth_onboarding.sql`](../supabase/migrations/20261221090000_auth_onboarding.sql)
  — owner onboarding columns, `apply_signup_role_request` and its grants.
- [`docs/ACCOUNT_DELETION.md`](./ACCOUNT_DELETION.md) — account deletion flow and database cascade.

---

## 1. Architecture

- **Server-rendered auth.** Auth uses `@supabase/ssr` cookie sessions. `web/src/proxy.ts` runs
  `updateSession` on every matched request, refreshing the access token and enforcing route
  protection before a page renders.
- **Authorization is server-side.** Every protected page and server action calls `requireUser()`
  or `requireRole(...)` from `web/src/lib/auth/session.ts`. Those helpers always call
  `supabase.auth.getUser()` (never `getSession()`) and load the role from `public.profiles.role`.
  `user_metadata` is never read for roles.
- **Role is a request at signup.** The signup form only allows `student` or `owner`; the Zod schema
  `signupSchema` in `shared/src/schemas/auth.ts` also rejects `admin`. After Supabase creates the
  user, the server calls the service-role-only database function
  `public.apply_signup_role_request(p_user_id uuid, p_requested_role public.user_role)`. The
  function:
  - accepts only `student` or `owner` (rejects `admin` and any other value);
  - only moves a user from `student` to `owner` within 30 minutes of profile creation;
  - is revoked from `anon` and `authenticated` and granted only to `postgres` / `service_role`.
  The same call runs in the OAuth callback, using the `roomi_signup_role` cookie set before the
  Google redirect. A failure is logged but never blocks account creation; the account simply stays
  `student`.
- **Admin assignment** happens only outside the app, through the service-role-only
  `public.set_user_role` function (the actor must already be an admin). There is no UI path to
  become an admin.
- **`profiles.role` is the only source of truth.** A `BEFORE UPDATE` trigger blocks role changes
  unless the request is from an admin or the service role.

### Route protection

| Path                                                        | Requirement                    | When the check fails                         |
| ----------------------------------------------------------- | ------------------------------ | -------------------------------------------- |
| `/student`, `/student/*`                                    | Signed in, `role === 'student'` | `/login?next=<path>` or HTTP 403 forbidden page |
| `/owner`, `/owner/*`, `/add-listing`                        | Signed in, `role === 'owner'`  | `/login?next=<path>` or HTTP 403 forbidden page |
| `/admin`, `/admin/*`                                        | Signed in, `role === 'admin'`  | `/login?next=<path>` or HTTP 403 forbidden page |
| `/dashboard`, `/saved`, `/chat`, `/profile`, `/onboarding`  | Signed in                      | Redirect to `/login?next=<path>`             |
| `/login`, `/signup` while signed in                          | —                              | Redirect to safe `next` or `/dashboard` (resolved to the role home) |

Middleware runs the coarse gate so a wrong-role navigation never reaches the page. The role is
always read from `public.profiles` (never client metadata or user claims). Cross-role URLs are
rewritten to the internal `/forbidden` page with **HTTP 403** (`forbidden()` via
`experimental.authInterrupts: true`), keeping the address the visitor typed; direct navigation to
`/forbidden` also returns 403. Pages, server actions and route handlers re-check with
`requireRole()` (which calls `forbidden()` on mismatch) and `requireUser()`, so bypassing
middleware (direct server action call, stale prefetch) still fails closed. If the profile row
cannot be read during a role-gated navigation, middleware redirects to `/dashboard?error=profile`.

`/onboarding` is protected by middleware but is not role-gated there. The page sends admins to
`/admin`, sends completed profiles to their role home (`/student`, `/owner` or `/admin`) unless
`?edit=1`, and lets `?edit=1` edit details from the shared role profile screen.

Legacy aliases resolve to the signed-in role's home or equivalent screen: `/dashboard` → role home
(or `/onboarding` when incomplete); `/saved` → `/student/saved` for students, else role home;
`/chat` → `/student/enquiries` (student), `/owner/enquiries` (owner), else role home; `/profile` →
`{roleHome}/profile`; `/add-listing` → `/owner/listings/new` for owners, 403 for other roles.

`requireUser()` appends `reason=session` to its login redirect. Middleware skips the
"signed-in users leave /login" redirect when `reason=session` is present, so a signed-in user
whose profile lookup fails on `/login` does not bounce forever; the login page shows "Please
sign in again to continue."

### `next` parameter safety

`safeNextPath()` in `web/src/lib/auth/redirect.ts` only accepts same-origin relative paths. It
rejects absolute URLs, protocol-relative URLs (`//…`), backslashes, control characters, encoded
variants that resolve to another origin, and `/login` / `/signup` as targets. Anything rejected
falls back to `/dashboard`, which resolves the signed-in role to its home (or `/onboarding` when
the profile is incomplete). The login form carries the validated `next` value in a hidden field
and `loginAction` validates it again server-side.

---

## 2. Environment variables

All app secrets live in `web/.env.local` locally (template in [`web/.env.example`](../web/.env.example)).
Never print or commit real values.

| Variable | Scope | Required for | Notes |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | public | Auth redirects, metadata | Must match Supabase **Site URL** (e.g. `http://localhost:3000`). All auth redirects target this origin. |
| `NEXT_PUBLIC_SUPABASE_URL` | public | Everything | Staging project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | public | Everything | Anon/publishable key. |
| `SUPABASE_SERVICE_ROLE_KEY` | **server only** | Owner signup request, OAuth role request, account deletion | Without it, signup still works but every account stays `student`; account deletion shows a configuration error. |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | **server only** | Shared rate limiting in production | Optional. When blank, the limiter falls back to a bounded in-memory window (per server instance; resets on restart). |
| `RESEND_API_KEY`, `EMAIL_FROM` | **server only** | Future app-sent email | Not used for Supabase Auth mail; auth emails are sent from Supabase SMTP settings (see §5). |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | public | CAPTCHA on email-sending auth forms | Cloudflare Turnstile site key. Leave blank to keep the widgets hidden in local setup. |
| `TURNSTILE_SECRET_KEY` | **server only** | Verifying CAPTCHA tokens | Cloudflare Turnstile secret key. When blank, server-side CAPTCHA checks are skipped; set both keys in staging/production. |
| Google OAuth client ID/secret | Supabase dashboard only | Google sign-in | The app needs no Google env vars. |

`SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD` are tooling-only (migrations, DB scripts) and
are never read by the running app.

---

## 3. Supabase Auth configuration

Configure these in **Supabase Dashboard → Authentication** (or via the Management API when
token permissions allow):

1. **Email provider**: enabled, "Confirm email" **on**. Staging currently has autoconfirm off
   (`mailer_autoconfirm = false`).
2. **Site URL**: must equal `NEXT_PUBLIC_SITE_URL` (`http://localhost:3000` for local/staging
   development, `https://roomi.app` in production). See §4 for why the full URL matters.
3. **Redirect URLs**: the app sends every email/OAuth `redirectTo` to the **Site URL root** (no
   path). Add, when the allowlist is editable:
   - `http://localhost:3000`
   - preview origins such as `https://*-<team>.vercel.app`
   - production: `https://roomi.app`, `https://www.roomi.app` (see
     [`supabase/config/production.md`](../supabase/config/production.md))
4. **Password policy**: Part 4's shared schema requires at least 8 characters with a letter and a
   number (`passwordSchema`), max 72. Set the Supabase minimum to 8 to match (staging currently
   allows 6; the app schema is stricter either way). Enable **Prevent use of leaked passwords** on
   Pro plans or above.
5. **Google provider**: see §6.
6. **Email templates**: see §5.
7. **Rate limits**: tune `rate_limit_email_sent` if your plan allows (see §5 and §9).

---

## 4. Redirects, callbacks and the Site URL root workaround

### Why redirects target the root

On the staging project the Management API rejects auth config writes with
`403 auth_config_write` (the access token lacks permission), so the redirect allowlist cannot be
edited (`uri_allow_list` is empty). Supabase always allows the exact **Site URL**, so the app
passes `emailRedirectTo: NEXT_PUBLIC_SITE_URL` / `redirectTo: NEXT_PUBLIC_SITE_URL` with no
path. `web/src/lib/supabase/middleware.ts` then forwards the root request to the right handler:

| Incoming at `/` | Cookie state | Forwarded to |
| --- | --- | --- |
| `?code=…` | `roomi_auth_intent=oauth` | `/auth/callback` |
| `?token_hash=…` (or `?code=…` with another/no intent) | — | `/auth/confirm` |
| `?error=…` or `?error_code=…` | `oauth` intent | `/login?error=oauth` (pending cookies cleared) |
| `?error=…` or `?error_code=…` | any other intent | `/login?error=auth-link` (pending cookies cleared) |

The forwarding redirect copies all session cookies set during `updateSession`, so the PKCE code
verifier cookie survives. The root workaround remains valid even after the allowlist is fixed,
because the Site URL itself is always allowed. Production should still list the explicit
redirect URLs for clarity and future flexibility.

### Auth cookies

Set by the app as `HttpOnly`, `SameSite=Lax`, `Secure` in production, `Path=/`:

| Cookie | Values | Max age | Purpose |
| --- | --- | --- | --- |
| `roomi_auth_intent` | `signup` / `recovery` / `oauth` | 30 min | Tells the root forwarder and `/auth/confirm` which flow is in progress; selects the error message on failure. |
| `roomi_auth_next` | safe relative path | 30 min | Post-auth destination used when the provider/link does not echo `next`. |
| `roomi_signup_role` | `student` / `owner` | 30 min | Role request to apply after Google OAuth signup. |
| `roomi_password_recovery` | `1` | 15 min | Marks a session verified with an emailed reset code so `/reset-password` and `resetPasswordAction` will accept a new password. |
| `roomi_password_reset_email` | normalized email | 60 min | Remembers which email requested a one-time reset code so `/forgot-password/verify` can verify it without putting the address in the URL. |

Pending cookies are cleared after a successful callback, on auth-link/OAuth failure, on normal
login, and on account deletion. `roomi_password_reset_email` is also cleared when the code is
verified, on normal login and by `/auth/confirm`. `roomi_password_recovery` is cleared on normal
login and when the reset code flow completes.

### Email link handlers

`/auth/confirm` accepts either:

- `?token_hash=<hash>&type=<signup|recovery|invite|magiclink|email|email_change>` — verified with
  `supabase.auth.verifyOtp({ token_hash, type })`; or
- `?code=<pkce code>` — exchanged with `supabase.auth.exchangeCodeForSession(code)`.

On success it redirects to the validated `next` from the query or `roomi_auth_next` cookie; the
default is `/onboarding` for signup and `/reset-password` for recovery. In the recovery case it
sets `roomi_password_recovery=1` for 15 minutes. Failures land on `/login?error=auth-link` (with
`next` preserved when it is not `/login`).

`/auth/callback` is the OAuth code exchange endpoint (`exchangeCodeForSession`), applies the
`roomi_signup_role` request through the service-role RPC when present, clears pending cookies and
redirects to the validated `next` (default `/dashboard`). Failures land on
`/login?error=oauth`.

---

## 5. Email delivery and templates

- **Staging** uses Supabase's built-in mailer, which is capped at **2 emails per hour**
  (`rate_limit_email_sent = 2`) and is not for production traffic. When the cap is hit, Supabase
  returns `429 over_email_send_rate_limit`; the signup, resend and forgot-password actions show
  "Too many emails have been sent right now. Wait a little and try again." instead of failing
  silently.
- **Production** needs custom SMTP. Configure **Authentication → SMTP Settings** with a verified
  sending domain (for example Resend's SMTP endpoint `smtp.resend.com`, port 465, user `resend`,
  password = Resend API key, sender from a verified domain) and raise the auth email rate limit
  appropriately. `RESEND_API_KEY` / `EMAIL_FROM` in `web/.env` are reserved for later app-sent
  transactional email; Supabase Auth does not read them.
- **Forgot-password emails a one-time code.** `/forgot-password` calls `resetPasswordForEmail`; the
  user then types the code from the email on `/forgot-password/verify`. This is the only flow that
  emails a password code — the signed-in "Change password" panel on profile pages asks for the
  current password directly and sends no email. The Supabase **Reset Password** email template
  must therefore include `{{ .Token }}` — otherwise the email contains only a link and the user
  has no code to type. On staging the Management API token lacks `auth_config_write` (PATCH
  returns 403), so this must be set once in the Supabase Dashboard:
  1. Open the project → **Authentication → Email Templates → Reset Password**.
  2. Set the subject to `{{ .Token }} is your Roomi password code` and use a body containing
     `{{ .Token }}`, for example:

     ```html
     <h2>Your Roomi password code</h2>
     <p>We received a request to change the password for your Roomi account. Enter this one-time
     code on the verification page:</p>
     <p style="font-size:24px;font-weight:700;letter-spacing:4px">{{ .Token }}</p>
     <p>This code expires after a short while and works only once. If you did not ask to change
     your password, you can safely ignore this email.</p>
     ```

     Optionally keep `<a href="{{ .ConfirmationURL }}">…</a>` as a fallback; `/auth/confirm`
     still handles an emailed link if a user opens one. The default staging template only has
     `{{ .ConfirmationURL }}`, so until this is changed the email will not show a code.
  3. Go to **Authentication → Rate Limits** and raise **Emails per hour** (staging currently has
     `rate_limit_email_sent = 2`; 30 is a reasonable staging value). Without this, the second or
     third code request within an hour fails with "Too many emails have been sent right now.
     Wait a little and try again." Configure custom SMTP before production traffic.
- The templates must send users back through a supported route:
  - **Recommended (token hash):** point "Confirm signup" at
    `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup` and "Reset password" at
    `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery`. With the root
    workaround you can also keep the link on `{{ .SiteURL }}` and let middleware forward
    `?token_hash=…` to `/auth/confirm`.
  - **Default `{{ .ConfirmationURL }}`:** works too — Supabase verifies the token and redirects to
    the `redirectTo` (Site URL root) with a `code`, which middleware forwards to `/auth/confirm`
    (or `/auth/callback` when the intent cookie is `oauth`).
- Verification links and reset codes are single-use and expire according to the project's OTP
  expiry (staging: 3600 s; code entry is accepted for 15 minutes by the app's recovery cookie).
  Expired or reused reset codes show "That code is not right or has expired." on
  `/forgot-password/verify`; expired links show the generic "invalid or expired" message on
  `/login` or the expired-session state on `/reset-password`.
- The verify-email page lets a user request a new link (`resendVerificationAction`), subject to
  the `resendEmail` app rate limit and Supabase's mail cap.

### Bot protection (Cloudflare Turnstile)

Every server action that can trigger an email — `signupAction` (`signUp` confirmation email),
`forgotPasswordAction` (`resetPasswordForEmail`, used by both `/forgot-password` and the resend
button on `/forgot-password/verify`) and `resendVerificationAction` — verifies a Cloudflare
Turnstile token before applying rate limits or calling Supabase. Logged-in password change, login
and other actions do not send mail and have no CAPTCHA.

- **Setup:** create a Turnstile widget in the Cloudflare dashboard for each domain (add
  `localhost` for local testing), then put the **site key** in `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
  and the **secret key** in `TURNSTILE_SECRET_KEY` in `web/.env.local`, and in Vercel for deployed
  environments. Restart/redeploy after changing env vars.
- **How it works:** `TurnstileField` (`web/src/components/auth/turnstile-field.tsx`) lazy-loads
  Turnstile's explicit-render script, puts the token in a hidden `cf-turnstile-response` field
  and resets the one-time token after every action response. `verifyCaptcha`
  (`web/src/lib/captcha.ts`) POSTs the token to Cloudflare siteverify with the client IP
  (`x-forwarded-for`/`x-real-ip`) and a short timeout. A missing, expired or invalid token returns
  "Please complete the verification challenge before continuing." or "Verification failed.
  Refresh the page and try again." before any email is requested.
- **Without keys:** if `TURNSTILE_SECRET_KEY` is blank the server skips verification and the
  widget renders nothing (so local dev and Playwright keep working). Both keys are required in
  staging and production; a missing key pair silently disables the protection, so check both are
  set before launch.
- **Defense in depth:** the in-app rate limits (§7) still apply after CAPTCHA. Because the Supabase
  anon key is public, a bot could call Supabase's auth endpoints directly; also enable
  **Supabase Dashboard → Authentication → Attack Protection / Bot and Abuse Protection** with the
  same Turnstile secret (or keep Supabase's own email rate limit low) before launch.

---

## 6. Google OAuth

The app-side flow is already implemented:

- Signup and login render `GoogleAuthButton`, which posts `googleAuthAction`. For signup it also
  carries the selected `roleRequest`; the action stores `roomi_signup_role` before redirecting to
  Google.
- `googleAuthAction` sets `roomi_auth_intent=oauth` and a safe `next` (default `/onboarding` for
  signup, `/dashboard` for login, which resolves to the role home or `/onboarding`), calls
  `supabase.auth.signInWithOAuth({ provider: 'google',
  options: { redirectTo: NEXT_PUBLIC_SITE_URL } })` and redirects the browser to the returned URL.
- On return, the Site URL root has `?code=…`; middleware detects intent `oauth` and forwards to
  `/auth/callback`, which exchanges the code, applies any pending role request, and redirects to
  the destination.
- `/auth/callback` reads the user's profile after the exchange. When the destination is the
  default `/dashboard` and the profile is incomplete (the normal case for a brand-new Google
  account, including one recreated with the same Google email after account deletion), the user
  is sent to `/onboarding` instead of the dashboard. If the auth user was created in the last
  five minutes, the redirect adds `?welcome=1`, which shows "Welcome to Roomi. Your new account is
  ready — finish setting it up below." Explicit deep links such as `/saved` are preserved. The
  same rule lives in `resolvePostAuthDestination` and is shared with email login.
- Google OAuth always signs in **or creates** an account: after an account deletion, returning to
  "Continue with Google" with the same Google account creates a fresh auth user (new UUID, new
  role/profiles row, no old data) rather than restoring the deleted account. Supabase has no
  separate "ask to sign up" step for OAuth; the onboarding redirect and welcome notice make the
  new-account state explicit. To become a PG owner through Google, start from `/signup` and choose
  "I'm a PG owner" first; a Google login from `/login` creates a student account.
- If the link fails or the provider is disabled, Supabase redirects to the Site URL with
  `?error=…`; middleware clears pending cookies and lands on `/login?error=oauth`, which shows
  "Google sign-in did not complete. Try again, or use your email and password."

To enable Google sign-in on a project:

1. In Google Cloud Console create an OAuth consent screen and a **Web application** OAuth client.
2. Add the authorised redirect URI
   `https://<project-ref>.supabase.co/auth/v1/callback` (Supabase's callback, not the app's).
3. In **Supabase Dashboard → Authentication → Providers → Google**, enable the provider and paste
   the client ID and secret.
4. Ensure the app origin/Site URL is allowed (see §3–§4).
5. Test: from `/login`, the Google button should reach Google's consent screen and return to
   `/auth/callback`. New/incomplete accounts land on `/onboarding?welcome=1`; complete accounts
   resolve `/dashboard` to their role home (`/student`, `/owner` or `/admin`).

`googleAuthAction` reads the project's public auth settings (`GET /auth/v1/settings`) before
starting the redirect. If the provider is disabled, it returns the in-app message "Google sign-in
is not available right now. Use email and password instead." instead of navigating to GoTrue's
raw `{"code":400,...,"msg":"Unsupported provider: provider is not enabled"}` JSON response. If
the settings request fails, the action proceeds and the normal OAuth error path still applies.

**Staging status:** Google OAuth is **enabled and verified working**. The staging Supabase project
reports `google: true` in `/auth/v1/settings`; clicking the button reaches Google's consent screen
with the Supabase callback (`https://<staging-ref>.supabase.co/auth/v1/callback`) and returns
through `/auth/callback`. The Google OAuth client is configured in the Supabase dashboard and the
app needs no Google environment variables. Production still needs its own OAuth client for the
production project's callback URL (§15 deployment work).

---

## 7. Rate limits

`web/src/lib/rate-limit.ts` implements a fixed-window limiter. It uses Upstash Redis REST when
`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are set (shared across serverless
instances), and otherwise a bounded in-memory map (5000 keys max). A failed Upstash request logs
and falls back to memory. Keys are namespaced `roomi:ratelimit:<name>:<identifier>`; identifiers
are sanitized to `[a-zA-Z0-9:._@-]`, max 160 chars.

Buckets are keyed by **client IP**: the first `x-forwarded-for` entry, else `x-real-ip`, else
`local`. Limits are defined in `RATE_LIMITS`:

| Action (`RATE_LIMITS` key) | Limit | Window |
| --- | --- | --- |
| Login (`login`) | 20 attempts | 10 minutes |
| Signup (`signup`) | 10 attempts | 30 minutes |
| Forgot/reset password request (`passwordReset`) | 5 requests | 15 minutes |
| Verify reset code (`verifyResetCode`) | 10 attempts | 15 minutes |
| Resend verification email (`resendEmail`) | 5 requests | 15 minutes |
| Complete password reset or signed-in password change (`changePassword`) | 10 attempts | 15 minutes |
| Delete account (`deleteAccount`) | 5 attempts | 1 hour |
| Start Google OAuth (`oauth`) | 20 attempts | 10 minutes |

When a limit is exceeded, the action returns "Too many attempts. Try again in about N
minutes." and never calls Supabase. In
production, configure Upstash so limits are shared across instances and survive cold starts;
in-memory limits reset when the dev server or serverless instance restarts. The limiter is
intentionally not disabled in staging.

Behind a proxy/CDN, make sure the client IP header is set by the trusted proxy (Vercel sets
`x-forwarded-for`) and not spoofable from the public internet.

---

## 8. User flows

1. **Signup** (`/signup`): name, email, password (min 8, letter + number), role request
   (`student` or `owner`), terms checkbox, or Google. Server validates with Zod, applies the rate
   limit, calls `supabase.auth.signUp({ emailRedirectTo: siteUrl, data: { full_name } })`, applies
   the role request via service-role RPC, sets pending auth cookies and redirects to
   `/verify-email?email=…` (or `/onboarding` if Supabase returned a session immediately). Existing
   confirmed emails receive an obfuscated response and no role change. If email confirmation is
   disabled and a session exists, the user goes straight to onboarding.
2. **Verify email**: the emailed link goes through the root forwarder → `/auth/confirm` → session
   established → `/onboarding`. Unverified users trying to log in get "Verify your email before
   signing in." with a link to the resend flow.
3. **Onboarding** (`/onboarding`): protected, not role-gated in middleware.
   - Students: full name, Indian mobile number (normalized to `+91XXXXXXXXXX`), active college
     (from `colleges`), year of study, branch. The college list comes from the database, ordered
     by name; an explicit error/empty panel with retry links appears if it cannot load.
   - Owners: full name, phone, business name, property area, number of rooms/properties (1–500).
   - Admin accounts are redirected to `/admin`. A complete profile is redirected to its role home
     (`/student`, `/owner` or `/admin`) unless `?edit=1`. Non-edit completion redirects to the role
     home with `?onboarded=1` (e.g. `/student?onboarded=1`, `/owner?onboarded=1`); editing from
     `/profile` redirects to the role profile with `?updated=1` (e.g. `/student/profile?updated=1`).
     Role never changes through onboarding.
4. **Login** (`/login`): email + password (`loginAction`) or Google. `next` is validated before
   and after submission. The default destination `/dashboard` resolves the role to its home
   (`/student`, `/owner` or `/admin`), or `/onboarding` when the profile is incomplete; explicit
   deep links are preserved (for example `/saved` then resolves to `/student/saved` for students).
   Pending auth cookies are cleared on success. Failures show a single generic "Email or password
   is incorrect." message (no account enumeration), with a separate verified-email hint when
   Supabase reports `email_not_confirmed`.
5. **Forgot password — step 1** (`/forgot-password`): the user types their account email and
   `forgotPasswordAction` validates it, applies the `passwordReset` rate limit and calls
   `resetPasswordForEmail(email, { redirectTo: siteUrl() })`, which emails the one-time code (see
   §5 for the required template). It sets `roomi_password_reset_email` (httpOnly, 60 min),
   `roomi_auth_intent=recovery` and `roomi_auth_next=/reset-password`, then redirects to
   `/forgot-password/verify`. The response is the same whether or not the account exists. A
   Supabase 429 shows "Too many emails have been sent right now. Wait a little and try again."
   instead of redirecting.
6. **Forgot password — step 2** (`/forgot-password/verify`): without the
   `roomi_password_reset_email` cookie the page redirects back to `/forgot-password`. The user
   types the code from the email (`verifyResetCodeSchema` accepts 6–10 digits, ignoring spaces
   and dashes; staging sends 8 digits). `verifyResetCodeAction` applies the `verifyResetCode`
   rate limit, calls `supabase.auth.verifyOtp({ email, token, type: 'recovery' })`, and on success
   keeps the session cookies, sets `roomi_password_recovery=1` for 15 minutes, clears the
   reset-email cookie and redirects to `/reset-password`. A wrong or expired code returns "That
   code is not right or has expired." The page also has a "Resend code" button that reuses
   `forgotPasswordAction`, and a "Use a different email" link back to `/forgot-password`.
   If someone opens a recovery link from the email instead, `/auth/confirm` verifies it the old
   way, sets the same recovery cookie and lands on `/reset-password`.
7. **Forgot password — step 3** (`/reset-password`): requires a signed-in viewer and
   `roomi_password_recovery=1`; otherwise the page shows the expired-session state with a
   "Request a new code" link. `resetPasswordAction` re-checks the cookie, calls
   `auth.getUser()` directly (not `requireUser`, so accounts with an unfinished profile can still
   set a password), applies the `changePassword` rate limit and calls
   `updateUser({ password })`. It handles 429 and `same_password`, signs out other sessions
   (`signOut({ scope: 'others' })`), clears the local session and redirects to
   `/login?notice=password-updated`, where the login page shows "Password updated. Sign in with
   your new password to continue."
8. **Account settings** (`/student/profile`, `/owner/profile`, `/admin/profile`; legacy `/profile`
   redirects to the role profile): shared `ProfileSettings` shows profile summary, role,
   member-since date, edit-details link, notification preferences, role-specific details (student
   college/year/branch or owner business/verification status), the "Change password" panel, the
   deletion panel and sign-out. The "Change password" panel renders `ChangePasswordForm` and is
   direct — it sends no email code. Email/password accounts enter their current password, new
   password and confirmation; `changePasswordAction` re-checks `requireUser()`, applies the
   `changePassword` rate limit, verifies the current password with `signInWithPassword`, calls
   `updateUser({ password })`, signs out other sessions and returns "Password updated. Other
   sessions have been signed out." on the same page. Google-only accounts see no current-password
   field and can set a password directly (`hasEmailIdentity` is derived from the server user's
   identities). The one-time email-code flow belongs only to `/forgot-password`.
9. **Sign out**: `signOutAction` clears the local session and redirects to `/`. It is idempotent
   and does not require a valid user, since it grants no privileged access. The account menu links
   to the role home, role-specific shortcuts (`Saved rooms`, `Enquiries`, owner `Add a listing`,
   admin console where relevant), `Account settings`, `Scout rooms` and `Sign out`.
10. **Delete account**: see [`docs/ACCOUNT_DELETION.md`](./ACCOUNT_DELETION.md).

### Role-aware navigation and dashboards

- **Student** (`/student/*`): Home, Saved, Recently viewed, Enquiries, My reviews, Alerts, Safety,
  Profile. Home has search/quick filters, recently viewed, "New near you" and recommended rooms;
  Saved supports price-changed/unavailable badges and side-by-side comparison of up to three rooms;
  Alerts manages saved searches and shows notifications; Safety reports listings and shows tips.
- **Owner** (`/owner/*`): Overview, My listings, Enquiries, Reviews, Analytics, Promote, Payments,
  Profile. My listings manages draft/pending/approved/rejected/hidden status, the eight-step
  add/edit form, vacancy tracking and "Mark as filled"; Enquiries shows only student first name,
  year and time; Analytics uses the 7/30-day aggregate RPC; Promote/Payments degrade honestly when
  Razorpay is not configured.
- **Admin** (`/admin/*`): Overview, Listings, Reports, Profile. Moderation actions use the
  admin-scoped server client after `requireRole('admin')`.
- Each role has its own layout (`web/src/app/{student,owner,admin}/layout.tsx`), loading/error
  shells and labelled navigation (`Student/Owner/Admin dashboard navigation`), wrapped by
  `DashboardShell` with a shared notification bell and account menu. There is no CSS-only hiding
  between roles; nav items and data queries differ per role.
- `web/src/components/auth/user-menu.tsx` and the header expose only links appropriate to the
  viewer's role; the legacy `/dashboard`, `/saved`, `/chat`, `/profile` routes are redirects, never
  role dashboards themselves.
- All dashboard lists paginate with a server-bounded page size (`DASHBOARD_PAGE_SIZE = 12`) and
  every screen renders loading, empty and error states. Cross-role URLs render the `/forbidden`
  403 page (`403 · Not for this account`) with a role-aware back link.

---

## 9. Error handling and UI states

- Server actions return a consistent `AuthFormState`:
  `{ status: 'idle' | 'error' | 'success', message?, fieldErrors?, values?, verifyEmail? }`, consumed
  with React 19 `useActionState`. Validation errors use `fieldErrors` and preserve safe `values`
  (never the password). Forms provide `role="alert"` for errors and `role="status"` for
  notices/successes.
- Every data screen has loading/empty/error states: the `/student`, `/owner` and `/admin` route
  groups each have `loading.tsx` and `error.tsx`; `/onboarding` has `loading.tsx` and an inline
  college error/empty panel; dashboard pages use shared `Panel`/`EmptyState`/`SectionError`
  primitives and honest failure states from real queries. `/forbidden` renders the 403 boundary.
- Auth entry pages (`/login`, `/signup`, `/forgot-password`, `/forgot-password/verify`,
  `/reset-password`, `/verify-email`)
  show inline notices for `notice=password-updated`, `reason=session`, `error=oauth`, and
  `error=auth-link`.
- `src/app/global-error.tsx`, `src/app/error.tsx`, `src/app/not-found.tsx` provide branded fallback
  screens.
- All auth forms use visible labels, 44 px minimum touch targets, visible focus rings (`--ring`),
  keyboard-operable password visibility toggles, and reduced-motion fallbacks.

---

## 10. Testing

- **Unit tests** (`npm run test`): 77 Vitest tests covering the shared auth/dashboard schemas
  (signup admin rejection, password rules, mismatch, reset-code normalization, signed-in
  change-password schema including current-password reuse and Google-only accounts, delete
  confirmation, onboarding phone normalization, listing form steps/validation including
  worldwide coordinate bounds, dashboard filters), `safeNextPath` open-redirect rejection,
  route-prefix predicates, `isOnboardingComplete`, maps-link coordinate parsing (worldwide
  bounds), Turnstile token verification/skip states, and rate-limit window/expiry/key
  isolation/sanitization.
- **RLS integration tests** (`npm run test:rls`): 22 tests against staging covering profile/role
  guards, public vs draft listings, saved listings, conversations/messages, payments, reports,
  analytics events, admin overrides, storage folder ownership, and the Part 5 additions: owner-A
  vs owner-B isolation, saved searches and match notifications (preference + dedupe), saved price
  snapshots, contact-enquiry RPC/status rules, owner analytics RPC validation/isolation,
  recently-viewed dedupe/delete, support requests, owner verification, listing capacity/featured
  guards, and contact-gated reviews + owner review reports/cascade.
- **E2E** (`npm run test:e2e`): Playwright specs in [`e2e/`](../e2e). They run against the Next.js
  app at `http://localhost:3000` (Playwright starts `npm run dev` if nothing is listening, or
  reuses a running server), using the locally installed Google Chrome via `channel: 'chrome'`
  (no Playwright browser download). `workers: 1`.
  - [`e2e/auth.spec.ts`](../e2e/auth.spec.ts): full signup → verify → onboarding → dashboard →
    logout journey, owner onboarding after login, server-side signup validation, login `next`
    handling, open-redirect attempts, wrong password, Google disabled-provider fallback,
    login/logout via the account menu, logged-out redirects for every protected route, the
    profile change-password + typed-confirmation delete-account flow, and the forgot-password
    emailed-code flow. The profile test rejects a wrong current password, updates directly (no
    email), signs out, proves the old password fails and the new one signs in, then deletes the
    account. The forgot-password test starts at `/forgot-password` ("Send code"), enters the code
    on `/forgot-password/verify` (using `admin.generateLink({ type: 'recovery' })` →
    `properties.email_otp`), sets the new password on `/reset-password`, then proves the old
    password fails and the new one signs in. When staging's email cap is hit, it sets the
    `roomi_password_reset_email` cookie in the test context and navigates directly to the verify
    page so the rest of the journey still runs.
  - [`e2e/roles.spec.ts`](../e2e/roles.spec.ts): student/owner/admin role homes and nav
    exclusivity, cross-role URLs returning HTTP 403 via `/forbidden` while keeping the requested
    path, legacy alias resolution, direct REST/RPC self-elevation attempts (`profiles.role`
    update blocked by the trigger, `apply_signup_role_request` and `set_user_role` unavailable to
    students/anon, `user_metadata.role=admin` ignored by the app), and tampered
    `roleRequest=admin` rejection at signup.
  - [`e2e/student-dashboard.spec.ts`](../e2e/student-dashboard.spec.ts): saves two approved rooms
    from `/listings/[id]`, sees both on `/student/saved`, selects them for comparison and checks
    rent/deposit/amenities/distance in the "Room comparison table".
  - [`e2e/owner-dashboard.spec.ts`](../e2e/owner-dashboard.spec.ts): completes the eight-step
    listing form, sees the new listing pending with bed counts, marks it filled via "Found through
    the platform" (accepting the confirm dialog) and verifies vacancy/availability in the DB.
  - [`e2e/dashboards.spec.ts`](../e2e/dashboards.spec.ts): verifies each role home at 360, 768 and
    1440 px has no horizontal overflow and that the three shells expose distinct nav landmarks,
    nav items and `h1` headings.
  - Fixtures in [`e2e/helpers/`](../e2e/helpers) read `web/.env.local` (or process env in CI) and
    use the service-role key only to seed and delete test users. Each test context sends a
    synthetic `x-forwarded-for` so in-memory rate-limit buckets do not collide between tests.
  - **Email cap caveat:** staging's built-in mailer allows 2 emails/hour. If the real UI signup
    hits `429 over_email_send_rate_limit`, the signup test verifies the honest rate-limit message,
    annotates the run, provisions the same unconfirmed account through the admin API (no email
    sent) and continues the verification journey using `admin.generateLink({ type: 'signup' })`
    → `/auth/confirm?token_hash=…&type=signup`. When the hourly cap has room, the test exercises
    the real signup path end-to-end with no fallback.
  - Test users are prefixed `roomi.e2e.` and are removed in `afterEach`/`finally`.
  - Reports/traces land in `playwright-report/` and `test-results/` (gitignored).

Run a single spec or test:

```bash
npm run test:e2e
npx playwright test e2e/auth.spec.ts -g "wrong password"
```

---

## 11. Staging notes and known limitations

- **`auth_config_write` 403:** the staging Management API token cannot update auth settings, so
  `uri_allow_list` remains empty, `rate_limit_email_sent` remains 2/hour, and leaked-password
  protection stays off (also a Pro-plan feature). The root-redirect workaround (§4) exists because
  of this; fix the settings in the dashboard or with a token that has auth-config permission.
- **Real email delivery** is not available on staging beyond the built-in mailer; Playwright
  verification uses admin-generated links/codes. Do not send student email from staging. The
  Reset Password template on staging is still link-only (`{{ .ConfirmationURL }}`) and the email
  limit is 2/hour because the Management API token cannot write auth config — update both in the
  Dashboard using the steps in §5 before testing the emailed-code forgot-password flow manually.
  The signed-in profile change-password flow does not depend on email templates or SMTP.
- **CAPTCHA keys are blank locally.** `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`
  are empty in `web/.env.local`, so Turnstile widgets stay hidden and the server skips the check
  (local dev and Playwright run unchanged). Create a Turnstile widget and add both keys before
  staging/production traffic (§5, "Bot protection").
- **Google OAuth** is enabled in staging and the consent flow is verified; production still needs a
  separate Google OAuth client pointed at the production Supabase callback (§6, Part 15).
- **Upstash** keys are blank locally, so rate limits are per-process in dev; configure Upstash in
  deployed environments.
- **Service-role functions and env:** `requireRole`, `apply_signup_role_request` and account
  deletion depend on `SUPABASE_SERVICE_ROLE_KEY` being present and server-only. Never expose it
  via `NEXT_PUBLIC_*`.
- **Profiles and RLS:** `profiles` select/update are restricted to the owning user; column-level
  `UPDATE` grants allow only `full_name`, `avatar_url`, `phone`, `college_id`, `college_year`,
  `branch`, `business_name`, `property_area` and `property_count`; the guard trigger preserves
  role integrity. The owner onboarding fields (`business_name`, `property_area`,
  `property_count`) were added in migration `20261221090000_auth_onboarding.sql` and granted to
  `authenticated` in `20261222120000_owner_onboarding_grants.sql`. Active launch college data is
  seeded by that migration.
