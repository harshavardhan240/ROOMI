# Roomi design system — Terracotta

Roomi's current visual direction is **Terracotta**: deep espresso ink, warm terracotta accents and
an editorial serif voice. It replaced the earlier light "morning cream" pass; the night-to-morning
feeling now lives inside the illustrated scroll story while the page itself sits in a warm, dark
studio. This is an **interim direction** — polished enough to use and review, with final visual
refinement planned for later — so keep everything token-driven and easy to adjust.

Tokens live in [`web/src/app/globals.css`](../web/src/app/globals.css); if a value changes, change
it there and update this file.

---

## 1. Brand foundations

| Item           | Value                                                               |
| -------------- | ------------------------------------------------------------------- |
| Name           | **Roomi**                                                           |
| Tagline        | _Find your room. Live your dream._                                  |
| Launch college | SRM Institute of Science and Technology, Ramapuram, Chennai         |
| Personality    | Warm, reassuring, a little editorial. A helpful senior, not a broker. |
| Mode           | **Dark only** (`color-scheme: dark`): espresso background, cream ink, terracotta accents. |

Brand strings (name, tagline, description, launch college, city) come from
[`web/src/config/site.ts`](../web/src/config/site.ts) or the database — never hard-coded in
components. Colleges are data: onboarding reads active colleges from `public.colleges`, and
`siteConfig.primaryCollege` is only the marketing label for the launch campus.

### Logo

`BrandMark` ([`web/src/components/brand/brand-mark.tsx`](../web/src/components/brand/brand-mark.tsx))
pairs a terracotta line-art **arch with a dot** (an open doorway) with the lowercase wordmark
**roomi** in Fraunces medium, tight tracking (`-0.03em`). The wordmark is plain type + inline SVG,
so it stays crisp at every size. The favicon/app icon is
[`web/src/app/icon.svg`](../web/src/app/icon.svg): a dark espresso tile with the terracotta arch.

---

## 2. Colour

Defined once as CSS custom properties in `:root` and exposed to Tailwind through `@theme inline`.
**Use token names, never raw hex values** in components. The only palette exceptions are the
`ListingArt` illustration palettes and the scroll-story scene, which are documented in their own
files.

| Token                 | Value                        | Role                                                              |
| --------------------- | ---------------------------- | ----------------------------------------------------------------- |
| `--background`        | `#17100d`                    | Page background, deep espresso                                    |
| `--surface`           | `#211712`                    | Cards, panels, dialogs                                            |
| `--surface-raised`    | `#2a1d17`                    | Nested surfaces, art backgrounds, hover fills                     |
| `--border`            | `rgb(247 237 226 / 12%)`     | Hairline border token (`border-border`)                           |
| `--border-strong`     | `rgb(247 237 226 / 26%)`     | Stronger outlines (`border-border-strong`)                        |
| `--foreground`        | `#f7ede2`                    | Warm cream ink text                                               |
| `--muted`             | `#c2ab9c`                    | Secondary copy, labels, captions                                  |
| `--accent`            | `#e87557`                    | Terracotta: primary CTA fills, highlights, markers, active states |
| `--accent-foreground` | `#1d0d07`                    | Text/icons placed on `--accent`                                   |
| `--accent-ink`        | `#1d0d07`                    | Same dark ink for text on accent fills                            |
| `--accent-soft`       | `#f0a58f`                    | Lighter terracotta for headline accent words and links            |
| `--accent-strong`     | `var(--accent-soft)` (alias) | Tailwind alias used for terracotta text/icons on dark surfaces   |
| `--dawn`              | `#f28a6d`                    | Hover state for accent buttons                                    |
| `--success`           | `#8fe0b4`                    | Positive states                                                   |
| `--warning`           | `#f4c07a`                    | Warnings                                                          |
| `--danger`            | `#ff9c8c`                    | Errors, destructive actions                                       |
| `--ring`              | `#f28a6d`                    | Focus outline                                                     |
| `--glow`              | `rgb(232 117 87 / 22%)`      | Soft terracotta glow                                              |

Tailwind classes: `bg-background`, `bg-surface`, `bg-surface-raised`, `text-foreground`,
`text-muted`, `text-accent`, `text-accent-soft`, `text-accent-strong`, `text-accent-foreground`,
`text-accent-ink`, `bg-accent`, `hover:bg-dawn`, `text-success`, `text-danger`,
`border-foreground/10`, `border-border-strong`, etc.

**Rules**

- `accent` is a **fill** (buttons, active pills, dots, stars, markers). Text or icons on an accent
  fill use `accent-foreground` / `accent-ink` (dark espresso).
- On dark surfaces, terracotta **text and links** use `accent` for headings/eyebrows and
  `accent-soft` / `accent-strong` for inline links and hover text. Never put `muted` on `accent`.
- Terracotta is reserved for one primary action per view, active filter pills, focus accents and
  small highlights. Never use it for long body text.
- Hairline borders are `border-foreground/10`; inputs use `border-foreground/15`; secondary
  outline buttons use `border-foreground/25` (hover `border-accent` + `text-accent-strong`).
- **Primary pill CTA pattern**:
  `rounded-full bg-accent text-accent-foreground shadow-[0_18px_44px_-22px_rgba(232,117,87,0.85)] hover:bg-dawn`.
- Glows are radial terracotta on espresso: the body carries a soft
  `radial-gradient(circle at 18% 0%, rgb(232 117 87 / 9%), transparent 36rem)`; page and hero
  sections add `bg-[radial-gradient(ellipse_at_18%_0%,rgba(232,117,87,0.16),transparent_58%)]`;
  call-to-action panels use
  `radial-gradient(ellipse_at_50%_-20%, rgba(232,117,87,0.26) 0%, #211712 52%, #17100d 100%)`.
- Text contrast: `foreground` on `background`/`surface` and `muted` on `background`/`surface` pass
  WCAG AA; `accent-foreground` on `accent` passes for button text. Keep terracotta text to
  `accent-soft`/`accent-strong` where contrast is marginal.
- Selection uses `background: var(--accent)` with `color: var(--accent-foreground)`.

---

## 3. Typography

| Role      | Family                          | Tailwind       | Usage                                                       |
| --------- | ------------------------------- | -------------- | ----------------------------------------------------------- |
| Display   | **Fraunces** (medium + italic)  | `font-display` | Headings, prices, big numbers, brand wordmark               |
| Body / UI | **Inter** (400–700)             | `font-sans`    | Paragraphs, labels, inputs, metadata, footer, buttons       |

Both load through `next/font/google` in [`web/src/app/layout.tsx`](../web/src/app/layout.tsx) with
`display: swap`, exposed as `--font-fraunces` and `--font-inter`. Fraunces loads normal and italic
styles. Headings use **medium (500)** weight and tight negative tracking, not bold.

**Accent words** — a signature of the direction: key headings end on one word set in italic
terracotta, e.g. `A room that feels like <em className="italic text-accent">yours.</em>`,
`Good to see you <em>again.</em>`, `Check your <em>inbox.</em>`, `Your details, your <em>rules.</em>`.

**Scale (fluid where it matters)**

| Level            | Classes                                                                                 |
| ---------------- | --------------------------------------------------------------------------------------- |
| Hero wordmark    | `font-display text-[clamp(3.1rem,8.8vw,5.7rem)] font-medium leading-[0.93] tracking-[-0.045em]` |
| Marketing h1     | `font-display text-[clamp(2.8rem,7vw,4.75rem)] font-medium leading-[0.95] tracking-[-0.045em]` |
| App/auth h1      | `font-display text-[clamp(2.5rem,6vw,4.2rem)] font-medium leading-[0.98] tracking-[-0.04em]` |
| Section title h2 | `font-display text-[clamp(2rem,3.5vw,2.8rem)] font-medium leading-[1.05] tracking-[-0.03em]` |
| Card / item h3   | `font-display text-xl sm:text-2xl font-medium tracking-[-0.02em]`                      |
| Eyebrow          | `text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent`                   |
| Body             | `text-sm sm:text-[15px] leading-7 text-muted`                                           |
| Fine print       | `text-xs leading-6 text-muted`                                                          |

Headings use `text-balance`; long body copy stays within roughly 60–65 characters
(`max-w-lg`–`max-w-xl`).

---

## 4. Layout, shape and surfaces

- **Containers**: header `max-w-[1160px]`, marketing pages `max-w-6xl` (hero uses
  `max-w-[1160px]`), onboarding `max-w-[860px]`, protected app pages `max-w-4xl`–`max-w-5xl`,
  auth shell split layout on `lg`.
- **Section rhythm**: `py-20 sm:py-28`; inner page heroes open with `pt-28 sm:pt-36`.
- **Radius**: buttons, inputs, chips and nav pills are `rounded-full`; cards use `rounded-card`
  (`1rem`); content cards and panels use `rounded-[1.75rem]`–`rounded-[2rem]`; small callouts
  `rounded-xl`–`rounded-2xl`.
- **Borders**: hairline `border-foreground/10`, stronger `border-foreground/25` or
  `border-border-strong`; terracotta hover `hover:border-accent` / `hover:border-accent/60`;
  destructive panels `border-danger/25`.
- **Shadows**: deep, soft black shadows (`rgba(0,0,0,0.8–0.9)`) plus terracotta CTA glow. Never
  use light-theme amber shadows.
- **Glass**: sticky header solidifies to `bg-[#17100d]/85 backdrop-blur-xl` with a hairline
  bottom border; cards/panels commonly use `bg-surface/85` + `backdrop-blur`; badges on artwork
  use `bg-[#17100d]/75–80 backdrop-blur`.
- **Grain**: `.grain::after` adds subtle SVG-noise (`soft-light`, 5% opacity) on the hero.
- **Glow**: terracotta radial washes behind hero/sections and large blurred accent blobs
  (`bg-accent/10 blur-3xl`) give warmth on the espresso base. Small seeded dots/sparkles are
  deterministic so server and client markup match.

---

## 5. Motion

Motion is isolated in **client components** with GSAP + `@gsap/react`'s `useGSAP` (or plain
`useEffect` cleanup for pointer-only effects). No animation library runs in server components,
and no heavy 3D or video backgrounds are used.

**Allowed properties**: `transform` (`x`, `y`, `rotate`, `scale`, `scaleX`, `scaleY`),
`opacity`/`visibility` (`autoAlpha`), and `clip`/CSS-driven fades. Avoid animating layout
(width, height, top, left) or expensive filters.

### Signature moments

| Moment             | Where                         | Behaviour                                                                                       |
| ------------------ | ----------------------------- | ----------------------------------------------------------------------------------------------- |
| Hero reveal        | `home/hero.tsx`               | Eyebrow, headline, copy, CTA and facts rise in (`y` + opacity, 0.85 s, 0.1 s stagger); the room figure and quote card follow with a soft scale/tilt |
| Magnetic CTA       | `ui/magnetic-link.tsx`        | `Find a room` follows the pointer slightly and springs back on leave                            |
| Pinned room story  | `home/scroll-story.tsx`       | ScrollTrigger pins the scene for `+=400%`: sleep → dawn light, wakes and **sits on the bed** → walks to the desk, **sits on the chair** and **opens the laptop** → the page **zooms into the laptop screen**, which grows into a full-viewport Roomi listings screen and hands off to the real featured listings below |
| Benefit bubbles    | `home/bubble-highlights.tsx`  | Scroll-scrubbed marker sweep + speech-bubble callout on three phrases: `easy reach`, `affordable prices`, `student comfort` |
| Card tilt + veil   | `listings/listing-card.tsx`   | Pointer move tilts the card up to ±6° in 3D (perspective 1100); the dark veil slides up to reveal the warm room illustration |
| Micro-interactions | links/buttons everywhere      | Arrow nudges, colour transitions, art scale on card hover, header state change                  |
| Glass header       | `site-header.tsx`             | Transparent over the hero, solidifies into dark espresso glass once scrolled                    |
| Loading motion     | `animate-pulse` skeletons     | Route-group loading skeletons in the role dashboards (`/student/*`, `/owner/*`, `/admin/*`) and onboarding keep layout stable |

### Room story beats

1. **Sleep** — night tint over the room, moon in the window, sleepy `Z`s float up.
2. **Morning light + sit on bed** — tint crossfades to warm dawn, sun rises, lamp/laptop glow warms
   up; sleeping pose swaps to a seated pose on the bed edge with a yawn.
3. **Walk to desk** — the figure gets up and walks to the chair with alternating arm/leg swings.
4. **Study** — student sits at the desk (back view), laptop lid opens (`scaleY` 0.04 → 1) and the
   screen lights up.
5. **Laptop zoom handoff** — the `data-zoom-overlay` layer starts transformed to match the laptop
   screen rect (measured from an unscaled SVG target) and scales to fill the pinned viewport,
   showing the featured-listings view. When the pin releases, the page continues into the real
   featured listing cards.

### Mobile and reduced-motion

- **Scroll story below `lg`**: pinning and zoom overlay are disabled (`gsap.matchMedia`). The scene
  becomes a play-on-view animation that runs once when scrolled into view; story beats render as
  stacked cards below it.
- **Benefit bubbles**: markers and callouts scrub in one after another as the section scrolls;
  they pop into place and stay.
- **`prefers-reduced-motion: reduce`**: hero skips its entrance and renders the final state; the
  story shows the final study pose/phase directly with the zoom overlay hidden; bubbles and
  markers show their highlighted final state; pointer-driven tilt and magnetism are disabled; CSS
  animations, transitions and smooth scrolling collapse to ~0 ms (global rule in `globals.css`).
- Every GSAP effect is created inside `useGSAP` or has effect cleanup that kills tweens, so route
  changes never leak.

---

## 6. Illustration and imagery

There are no real listing photos yet. Rooms are represented by an **inline SVG illustration**
([`web/src/components/listings/listing-art.tsx`](../web/src/components/listings/listing-art.tsx)):
a cozy room with a bed, window, fairy lights, poster, lamp and plant.

- Six **warm dark palettes** — `dusk`, `dawn`, `mint`, `peach`, `lilac`, `sand` — each with deep
  walls/floors, cream bedding, a terracotta-toned blanket, warm lamp glow and a sky-lit window;
  some variants mirror the composition, so a grid does not look cloned.
- Each listing in `web/src/data/listings.ts` pins one palette, so a card keeps its identity
  wherever it appears (hero uses `dawn`, featured listings use their own).
- The scroll-story room is a bespoke inline SVG in `scroll-story.tsx` (bed, window, nightstand,
  chair, desk, lamp, laptop and the student poses), tuned to the Terracotta palette.
- Art is `aria-hidden`; the listing title, area and rent carry the meaning.
- These are placeholders by design: listings are clearly labelled as demo/preview data on the
  home, scout and about pages and in the footer. When live listings arrive, `ListingArt` is
  replaced by real photos from Supabase Storage.

---

## 7. Components

| Component | Path | Notes |
| --- | --- | --- |
| `BrandMark` | `components/brand/brand-mark.tsx` | Terracotta arch + dot SVG and Fraunces lowercase wordmark |
| `SiteHeader` | `components/site-header.tsx` | Fixed glass bar, desktop pill nav (Home/About/Scout), auth CTA or `UserMenu`, mobile sheet |
| `SiteFooter` | `components/site-footer.tsx` | Brand blurb, explore links, neighbourhoods, demo-data note |
| `Hero` | `components/home/hero.tsx` | Terracotta editorial headline, facts, magnetic CTA, framed `ListingArt` figure with quote card |
| `ScrollStory` | `components/home/scroll-story.tsx` | Pinned four-phase GSAP story, laptop zoom overlay, mobile fallback |
| `BubbleHighlights` | `components/home/bubble-highlights.tsx` | Scroll-scrubbed marker + bubble callouts on benefit phrases |
| `MagneticLink` | `components/ui/magnetic-link.tsx` | Pointer-following primary pill CTA |
| `ListingArt` | `components/listings/listing-art.tsx` | Six-palette dark warm SVG room illustration |
| `ListingCard` | `components/listings/listing-card.tsx` | Tilt, sliding veil, rent/rating badges, amenities |
| `AmenityIcon` | `components/listings/amenity-icon.tsx` | Maps shared amenity keys to Lucide icons |
| `ScoutExplorer` | `components/scout/scout-explorer.tsx` | Client-side search, budget/distance/type filters, sort, empty state |
| `AuthShell` | `components/auth/auth-shell.tsx` | Split auth layout: editorial panel (kicker, Fraunces headline with italic accent, highlights default to launch college) + form card |
| `LoginForm`, `SignupForm`, `ForgotPasswordForm`, `VerifyResetCodeForm`, `ResetPasswordForm`, `ResendVerificationForm` | `components/auth/` | `useActionState` forms with inline `FormMessage` alerts, field errors, 44 px controls |
| `GoogleAuthButton` | `components/auth/google-auth-button.tsx` | Server-action OAuth start with pending state |
| `OnboardingForm` | `components/auth/onboarding-form.tsx` | Role-aware onboarding (student college flow vs owner business/property fields) |
| `DeleteAccountForm` | `components/auth/delete-account-form.tsx` | Account settings deletion; unlocks only on exact `DELETE`. |
| `TurnstileField` | `components/auth/turnstile-field.tsx` | Cloudflare Turnstile CAPTCHA widget on email-sending auth forms (signup, forgot password, resend verification); renders nothing until the site key is configured. |
| `ChangePasswordForm` | `components/auth/change-password-form.tsx` | Signed-in password change: current password (email/password accounts) + new + confirm, direct with no email code. |
| `AuthProvider`, `UserMenu`, `UserAvatar` | `components/auth/` | Client session context from the server viewer; role-aware menu; deterministic gradient/initial avatar |
| `DashboardShell`, `DashboardNav` | `components/dashboard/` | Role-specific workspace shell (`data-dashboard-role`) with distinct `aria-label` nav landmarks: Student (Home, Saved, Recently viewed, Enquiries, My reviews, Alerts, Safety, Profile), Owner (Overview, My listings, Enquiries, Reviews, Analytics, Promote, Payments, Profile), Admin (Overview, Listings, Reports, Profile); shared notification bell and avatar menu |
| `DashboardPageHeader`, `Panel`, `EmptyState`, `SectionError`, `StatCard`, `Pill`, `Pagination`, `FeedbackMessage` | `components/dashboard/` | Shared dashboard primitives: one `h1` per screen, loading/empty/error states, paginated lists (server page size 12), and feedback from `?notice=`, `?error=` or boolean success flags such as `?onboarded=1` |
| `ListingForm` | `components/owner/listing-form.tsx` | Eight-step owner listing editor: Basics, Location pin, Rent & deposit (with beds/occupancy), Amenities, House rules, Photos (max 8), Surroundings, Review & submit; inline errors stay on the failing step |
| `SavedCompareSelector` | `components/student/saved-compare.tsx` | Student saved-room grid with price-changed/unavailable badges and side-by-side comparison of up to three rooms |
| `SaveListingButton`, `ContactOwnerButtons`, `ViewLogger`, `AlertForm`, `NotificationBell`, `NotificationPreferencesForm`, `ReviewForms`, `PromoteCheckout`, `ProfileSettings` | `components/dashboard/`, `components/owner/`, `components/student/` | Student save/contact/enquiry/review/alert widgets, owner vacancy/enquiry/reply/promote widgets, and the shared profile/password/account settings panel mounted on each role's profile route |
| `FormField`, `PasswordField`, `FormMessage` | `components/ui/` | Shared pill inputs, accessible error/hint wiring, password visibility toggle, alert/status messages |
| Role workspaces | `app/student/`, `app/owner/`, `app/admin/` | Separate route groups, layouts, loading and error shells per role; legacy route-group screens were removed |
| `ForbiddenPage` | `app/forbidden.tsx`, `app/forbidden/page.tsx` | HTTP 403 boundary (`403 · Not for this account`) for cross-role URLs, with a role-aware back link |
| Avatar helper | `lib/avatar.ts` | Deterministic colour pair derived from the user id |

### Benefit bubbles

`BubbleHighlights` reads _"Student rooms around campus with **easy reach**, **affordable prices**
and **student comfort**."_ Each phrase has its own marker sweep (`bg-accent/35`, warm gold
`#e9b26a/35`, soft sage `#8fbf9a/35`) and a rotated cream speech-bubble callout with espresso
text above it:

- `easy reach` → `0.4–4.2 km from SRM`
- `affordable prices` → `₹7,200 – ₹15,500 / month`
- `student comfort` → `Verified · Wi-Fi, food, AC`

Callouts are `aria-hidden` decorative reinforcement; the phrase text carries the meaning, and the
numbers match the demo listing data.

### Auth and account UI

- Auth entry pages (`/login`, `/signup`, `/forgot-password`, `/forgot-password/verify`,
  `/reset-password`, `/verify-email`)
  use `AuthShell`: a left editorial panel with Fraunces headline and a terracotta highlight card,
  and a right dark panel with the form(s). On `/login`, the Google button renders above a divider
  and the email/password form.
- Signed-in workspaces render inside the role's own layout (`/student`, `/owner`, `/admin`) with a
  `DashboardShell` (`data-dashboard-role`), the role's `DashboardNav` landmark, a shared
  notification bell and the account menu. Nav labels, home heading and available routes differ
  per role; there is no CSS-only hiding between roles.
- **Role boundaries:** middleware checks the role from `public.profiles` before rendering and
  rewrites cross-role paths to the internal `/forbidden` page with **HTTP 403** while keeping the
  requested URL. Every server action and role-guarded page re-checks with `requireRole()` and
  calls Next's `forbidden()` on mismatch. The `/forbidden` route itself also returns 403.
  Legacy aliases resolve to the signed-in role's home or equivalent screen (`/dashboard`,
  `/saved`, `/chat`, `/profile`, `/add-listing`), never another role's workspace.
- Feedback uses `FormMessage` tones: error (`border-danger/35 bg-danger/10 text-danger`,
  `role="alert"`), success (`border-success/30 bg-success/10 text-success`, `role="status"`), and
  info (`border-foreground/15 bg-foreground/[0.04] text-muted`, `role="status"`). Dashboard
  feedback is read from `?notice=`, `?error=` or boolean flags such as `?onboarded=1`.

---

## 8. Pages

### Public and auth routes

| Route | Purpose | Contents |
| --- | --- | --- |
| `/` | Home | Terracotta hero → pinned room story (ends zoomed into the laptop) → three featured demo listings → benefit bubbles → Roomi promises → closing CTA; `?account=deleted` shows the deletion notice |
| `/scout` | Search and filter | Header, search + sort, budget / distance / room type pills, results grid, empty state, owner CTA |
| `/about` | Why Roomi exists | Brand story, four values, three steps, launch-campus panel, closing CTA |
| `/listings/[id]` | Listing detail | Approved room details; signed-in students get save and contact actions, others are prompted to sign in |
| `/login` | Sign in | Google button, divider, email/password form, notices (`password-updated`, `reason=session`, `error=oauth`, `error=auth-link`) |
| `/signup` | Create account | Role request (student / PG owner), name, email, password, terms, Google option |
| `/forgot-password` | Request reset code | Email form (prefilled on profile "Change password"), sends a one-time code and redirects to `/forgot-password/verify` |
| `/forgot-password/verify` | Enter reset code | One-time numeric code form, resend-code button, use-a-different-email and back-to-sign-in links |
| `/reset-password` | Choose new password | Requires session + recovery marker; expired-session state with request-new-code CTA |
| `/verify-email` | Check inbox | Shows email, resend form, sign-in / different-email links |
| `/onboarding` | Complete profile | Role-aware student/owner form; completed users are sent to their role home unless `?edit=1`; explicit college error/empty panel |
| `/auth/callback`, `/auth/confirm` | Route handlers | OAuth code exchange and email-link verification; no UI |
| `/forbidden` | Role boundary | Internal target for middleware denials (rewritten with HTTP 403) and direct links; shows `403 · Not for this account` with a role-aware back link |

### Student dashboard — `/student/*`

Student navigation: **Home · Saved · Recently viewed · Enquiries · My reviews · Alerts · Safety · Profile**.
Students never see owner/admin tools, listing management, analytics, payments or other users' data.

| Route | Contents |
| --- | --- |
| `/student` | Greeting with first name, search + quick filters, recently viewed strip, "New near you", recommended rooms |
| `/student/saved` | Saved room grid (photo, rent, distance, availability), price-changed and unavailable badges, remove, and comparison of up to 3 rooms side by side (rent, deposit, availability, distance, amenities, room type) |
| `/student/recently-viewed` | Last 20 viewed rooms with a clear-history action |
| `/student/enquiries` | Enquiry list with contact statuses (contacted, visited, moved in, not interested) |
| `/student/reviews` | Edit or delete own reviews, allowed only for listings contacted or lived in |
| `/student/alerts` | Saved searches (budget, area, gender, amenities) with active toggle plus notification list |
| `/student/safety` | Report a listing and read safety tips |
| `/student/profile` | Shared `ProfileSettings`: name, college, year, branch, avatar, notification preferences, password, delete account |

### Owner studio — `/owner/*`

Owner navigation: **Overview · My listings · Enquiries · Reviews · Analytics · Promote · Payments · Profile**.
Owners only read rows tied to their own `owner_id`; they never see other owners' listings/analytics,
student saved lists, student profiles/contact details or admin tools.

| Route | Contents |
| --- | --- |
| `/owner` | Cards for active listings, vacant beds, enquiries this week and pending approvals, plus a to-do list |
| `/owner/listings` | Paginated listings with draft/pending/approved/rejected/hidden chips, edit/duplicate/delete, availability toggle and rejection-reason "Fix and resubmit"; editing an approved listing returns it to re-approval |
| `/owner/listings/new`, `/owner/listings/[id]` | Eight-step add/edit form (basics, location pin, rent/deposit + beds, amenities, house rules, photos max 8, surroundings, review & submit), vacancy tracking ("Mark as filled" with "Found through the platform") and ownership checks |
| `/owner/enquiries` | Leads per listing showing only student first name, year and time; owner moves status new → contacted → visited → filled |
| `/owner/reviews` | Reviews received, public reply and report abusive review |
| `/owner/analytics` | 7/30-day per-listing views, saves, contact clicks and enquiries via `owner_listing_analytics` plus improvement tips |
| `/owner/promote` | Featured plans, pricing, status/expiry and Razorpay checkout (honest unavailable state when keys are absent) |
| `/owner/payments` | Payment history, receipts and status; activation only after verified webhook |
| `/owner/profile` | Business/owner name, phone, ID verification status, request a verification visit, support contact |

### Admin console — `/admin/*`

Admin navigation: **Overview · Listings · Reports · Profile**. Admins see moderation queues and
support requests; admins do not get student or owner dashboards.

| Route | Purpose |
| --- | --- |
| `/admin` | Moderation overview and support request queue |
| `/admin/listings` | Review pending listings, approve/reject with reason, restore/hide as allowed by policy |
| `/admin/reports` | Review listing and review reports and resolve/dismiss them |
| `/admin/profile` | Shared profile settings for the admin account |

### Legacy aliases

| Legacy route | Signed-in destination |
| --- | --- |
| `/dashboard` | Role home (`/student`, `/owner` or `/admin`), or `/onboarding` when incomplete |
| `/saved` | `/student/saved` for students; otherwise the role home |
| `/chat` | `/student/enquiries` (student), `/owner/enquiries` (owner); otherwise the role home |
| `/profile` | Role home + `/profile` |
| `/add-listing` | `/owner/listings/new` for owners; 403 for other roles |

The main header navigation is **Home · About · Scout**. Active routes get a terracotta underline;
the header uses pill accents and a full-width sheet below `md`. Signed-in users see the avatar
menu instead of the Sign in / Sign up pill.

---

## 9. Accessibility

- Skip link to `#main`, a single `<h1>` per page when a hero/header is present, landmarks
  (`header`, `nav`, `main`, `footer`), and labelled mobile navigation.
- Each dashboard exposes its own labelled navigation landmark (`Student dashboard navigation`,
  `Owner dashboard navigation`, `Admin dashboard navigation`) with `aria-current="page"` on the
  active link. The 403 boundary announces `403 · Not for this account` and offers a role-aware
  back link; every role home has one distinct `<h1>`.
- Every dashboard data screen renders explicit loading, empty and error states; list pages paginate
  through `Pagination` and `?page=` with a server-bounded page size.
- Saved-room comparison uses a `<fieldset>` of checkboxes (up to three rooms) and a labelled
  `region` ("Room comparison table") with row headers for monthly rent, deposit, availability,
  distance, amenities and room type.
- Focus-visible outline uses `--ring` with a 3 px offset; never removed or replaced with
  `outline-none` without a visible alternative.
- Filters are buttons inside `<fieldset>`s with `aria-pressed`; the result count is a polite live
  region; empty states explain what to try next.
- Touch targets are at least 44 px tall on primary controls (`min-h-11`/`min-h-12`), including
  header controls, dashboard nav pills, password visibility toggles, auth links and account menu
  items.
- Forms: visible labels, `aria-invalid` + `aria-describedby` wiring for field errors/hints,
  `role="alert"` errors, `role="status"` notices, keyboard-operable password toggles with
  `aria-pressed`, and preserved non-secret values after validation errors.
- The account menu is a labelled button with `aria-expanded`/`aria-controls`, closes on outside
  pointer and Escape, and returns focus appropriately.
- The laptop zoom overlay is `aria-hidden`, `inert` and `pointer-events-none`; the real featured
  listings below remain the interactive, announced content.
- Bubble callouts are decorative (`aria-hidden`); benefit phrases remain real text and their
  claims match the demo listing data.
- Decorative art, sparkles, clouds and glows are `aria-hidden`; the story scene has a descriptive
  `role="img"` label.
- Motion respects `prefers-reduced-motion` (see §5).
- Layouts are mobile-first and verified at 360/390/768/1024/1440 px with no horizontal overflow
  (`overflow-x: clip` on `body` is a safety net, not a substitute for fluid layouts).

---

## 10. Demo-data and auth policy

- Marketing pages (home, scout, about) still use the 12 illustrated demo Chennai rooms from
  `web/src/data/listings.ts`, labelled demo/preview data in the footer and section notes. Staging
  also seeds 12 `[DEMO]` listings in Supabase marked `is_demo = true`; demo seed data must never
  be copied to production or treated as verified supply.
- Authentication, roles, onboarding, profiles and all three dashboards are **real**: Supabase Auth
  sessions, role read from `public.profiles` (never client metadata), RLS on every table, and
  explicit 403 boundaries enforced in middleware and again in `requireRole()` on pages, server
  actions and route handlers. Google sign-in requires provider credentials in Supabase (see
  [`docs/AUTH_SETUP.md`](./AUTH_SETUP.md)).
- Student, owner and admin workspaces read and write real rows — listings, photos, saved rooms,
  saved searches, recently viewed events, enquiries, reviews, reports, payments, support requests
  and notifications — with honest loading, empty and error states. There are no fake counts,
  conversations or payment activations in production paths.
- External services degrade honestly when unconfigured: promotion checkout and payment history
  report that Razorpay is unavailable until keys and a verified webhook are present (no client-side
  activation); Google Maps links are parsed locally so the owner location step needs no API key;
  transactional email/Redis (Resend/Upstash) and Sentry are optional and never claimed as sent or
  delivered when absent.
- Removing the remaining demo-listing notices is part of going live — not before live listing
  data and real photos replace the demo rows in marketing pages.
