# Account deletion and data cascade

Roomi lets a signed-in user permanently delete their own account from **Account settings**
(`/student/profile`, `/owner/profile` or `/admin/profile`; legacy `/profile` resolves to the
role's profile). This document describes the UI, the server flow, exactly what the database and
storage remove, and what is deliberately kept.

Implementation: `deleteAccountAction` in [`web/src/actions/auth.ts`](../web/src/actions/auth.ts),
UI in [`web/src/components/auth/delete-account-form.tsx`](../web/src/components/auth/delete-account-form.tsx)
and the danger-zone section of the shared
[`web/src/components/dashboard/profile-settings.tsx`](../web/src/components/dashboard/profile-settings.tsx)
rendered by each role's profile page.
Schema: `deleteAccountSchema` in [`shared/src/schemas/auth.ts`](../shared/src/schemas/auth.ts).

---

## 1. Confirmation

- The `/profile` (role profile) danger zone explains that deletion is permanent and lists what is removed.
- The user must type `DELETE` (exact capitals after trimming). The **Delete my account** button
  stays disabled until the input matches. This is a convenience gate only — the server
  re-validates the same exact-match rule with `deleteAccountSchema`
  (`confirmation: z.literal('DELETE')`), so bypassing the disabled button or calling the action
  directly cannot skip it.
- There is no grace period, soft-delete or restore. Once confirmed and processed, the account
  cannot be recovered.

## 2. Server flow

1. Validate the form with `deleteAccountSchema`; invalid confirmations return a
   `fieldErrors.confirmation` message before any privileged work happens.
2. `requireUser('/profile')` validates the session with `supabase.auth.getUser()` and loads the
   user. No request body ever supplies the user ID.
3. Rate limit: `RATE_LIMITS.deleteAccount` allows 5 attempts per hour per client IP. Over-limit
   requests return "Too many attempts. Try again in about N minutes."
4. If the service-role key is not configured (`hasSupabaseAdminEnv` is false), the action returns
   "Account deletion is not configured on this server yet. Please contact support." and changes
   nothing.
5. **Storage cleanup first** (`removeOwnedStorage`): for each of the `listing-photos` and
   `avatars` buckets, list `{userId}/` recursively (up to 4 levels deep, 100 entries per page),
   collect every file path, and remove them in chunks of 100.
   - This is best effort. A listing or remove error is logged (`[auth] storage cleanup failed…`)
     and does not block deletion — the user's right to delete their account wins over a storage
     hiccup. Because storage objects have no foreign key to `auth.users`, a failed cleanup can
     leave orphaned files in the bucket; check server logs for `storage cleanup` after incidents.
   - The storage RLS policies key every object on `(storage.foldername(name))[1] = auth.uid()`,
     so `{userId}/…` is the complete set of that user's uploaded objects.
6. **Delete the auth user** with the service-role Admin API:
   `admin.auth.admin.deleteUser(user.id)`. This removes the row in `auth.users` (email/password
   or Google identity, sessions and refresh tokens) and triggers the `ON DELETE CASCADE` chain
   described below in a single database transaction. If the Admin API fails, the action logs the
   status and returns "We could not delete your account right now. Please try again or contact
   support."; storage files removed in step 5 cannot be restored, so the account may remain with
   missing uploads in that failure case.
7. **Clear the local session**: `clearLocalSession()` calls `supabase.auth.signOut({ scope: 'local' })`
   (errors are logged and ignored) and clears any Supabase auth cookies plus the pending auth
   cookies so the browser does not keep a stale session. All other sessions are invalidated
   server-side when the auth user is deleted.
8. `revalidatePath('/', 'layout')` and redirect to `/?account=deleted`. The home page shows a
   success toast confirming the account was deleted.

---

## 3. Database cascade

The schema uses `ON DELETE CASCADE` from `auth.users` to `profiles` and from `profiles` and
`listings` to all user-generated data. Rules below are from the live foreign-key constraints in
`public` and `app` (verified against `pg_constraint` on staging, 2026-12-22).

### Direct effect of deleting `auth.users.id`

| Table.column | References | On delete | Effect |
| --- | --- | --- | --- |
| `public.profiles.id` | `auth.users(id)` | `CASCADE` | Profile row is removed. |
| `app.profile_public.id` | `profiles(id)` | `CASCADE` | Public profile projection is removed. |
| `public.listings.owner_id` | `profiles(id)` | `CASCADE` | Every listing the user owns is removed (which cascades further, see below). |
| `public.saved_listings.user_id` | `profiles(id)` | `CASCADE` | User's saved rooms are removed. |
| `public.conversations.student_id` | `profiles(id)` | `CASCADE` | Conversations where the user is the student are removed. |
| `public.conversations.owner_id` | `profiles(id)` | `CASCADE` | Conversations where the user is the owner are removed. |
| `public.messages.sender_id` | `profiles(id)` | `CASCADE` | Messages the user sent are removed. |
| `public.move_in_confirmations.student_id`, `.owner_id` | `profiles(id)` | `CASCADE` | Move-in confirmations involving the user are removed. |
| `public.notifications.user_id` | `profiles(id)` | `CASCADE` | User's notifications are removed. |
| `public.payments.owner_id` | `profiles(id)` | `CASCADE` | Payments where the user is the owner are removed. |
| `public.reports.reported_by` | `profiles(id)` | `CASCADE` | Reports the user filed are removed. |
| `public.reviews.reviewer_id` | `profiles(id)` | `CASCADE` | Reviews the user wrote are removed. |
| `public.roommate_posts.user_id` | `profiles(id)` | `CASCADE` | User's roommate posts are removed. |
| `public.listing_events.user_id` | `profiles(id)` | `SET NULL` | Listing analytics events are kept with `user_id` set to `NULL` (anonymous). |
| `public.admin_audit_log.admin_id` | `profiles(id)` | `SET NULL` | Audit entries are kept for accountability with `admin_id` set to `NULL` (anonymous). |

`public.profiles.college_id` references `colleges(id) ON DELETE SET NULL` — that rule belongs to
deleting a college, not a user.

### Secondary effect of cascading the user's listings

Deleting a user who owns listings cascades from `public.listings.id` to:

| Table.column | On delete | Effect |
| --- | --- | --- |
| `public.listing_photos.listing_id` | `CASCADE` | Photo metadata rows for the listing are removed. |
| `public.listing_events.listing_id` | `CASCADE` | Event history for the listing is removed. |
| `public.conversations.listing_id` | `CASCADE` | Enquiries about the listing (and their messages via `conversations`) are removed. |
| `public.messages.conversation_id` | `CASCADE` | Messages in those deleted conversations are removed. |
| `public.move_in_confirmations.listing_id` | `CASCADE` | Move-in confirmations for the listing are removed. |
| `public.payments.listing_id` | `CASCADE` | Payment records tied to the listing are removed. |
| `public.reports.listing_id` | `CASCADE` | Reports against the listing are removed. |
| `public.reviews.listing_id` | `CASCADE` | Reviews of the listing are removed. |
| `public.saved_listings.listing_id` | `CASCADE` | Other users' saves of the listing are removed. |

`public.listings.college_id` references `colleges(id) ON DELETE RESTRICT` — again only relevant
when deleting a college, not a user.

### What is kept

- `public.listing_events` rows for the user's activity remain with `user_id = NULL` (or are
  removed if they belonged to a listing the user owned, via the listing cascade).
- `public.admin_audit_log` rows remain with `admin_id = NULL`; the log keeps the action record
  without identifying the deleted admin.
- Nothing else identifies the deleted user after the cascade completes.

---

## 4. Storage cleanup

| Bucket | Path convention | How deletion finds it | Notes |
| --- | --- | --- | --- |
| `listing-photos` | `{userId}/…` (possibly nested `{userId}/{listingId}/…`) | Recursive listing from `{userId}` up to depth 4; file entries have a non-null `id`; folders are walked. | Up to 100 entries per page, files removed in chunks of 100. |
| `avatars` | `{userId}/…` | Same recursive listing. | Public-read objects; removal uses the service role. |

Storage objects do not participate in SQL cascades, which is why cleanup happens before
`deleteUser`. Because it is best-effort, any failures are logged and the deletion still
proceeds. If you need guaranteed cleanup later, add a periodic orphan sweep that lists bucket
folders not matching any `profiles.id`.

---

## 5. UI and accessibility

- The deletion panel is keyboard accessible; the input and button are labelled, and the
  confirmation hint explains the unlock rule.
- While the action is pending the button is disabled and reads "Deleting your account…".
- Server validation or configuration errors render in an alert (`role="alert"`).
- Success lands on the home page with a `role="status"` notice: "Your Roomi account and its data
  have been deleted." (URL `/?account=deleted`).

## 6. Verification checklist

Automated:

- Unit tests (`shared/src/schemas/auth.test.ts`) cover `deleteAccountSchema`: exact `DELETE`
  passes; lowercase, extra words, whitespace-only and empty values fail.
- `web/src/lib/auth/profile.test.ts`, `redirect.test.ts` and `rate-limit.test.ts` cover the
  surrounding auth helpers.
- Playwright (`e2e/auth.spec.ts`) covers changing the password from `/profile`, signing in with
  the new password (and rejecting the old one), the typed `DELETE` confirmation gating the
  button, the deletion redirect/notice, removal of the `auth.users` row, and the cleared
  session.

Manual / staging:

1. Sign in, open `/profile`, confirm the button stays disabled until `DELETE` is typed exactly.
2. Confirm deletion redirects to `/?account=deleted` with the toast, and `GET /profile` then
   redirects to `/login?next=%2Fprofile`.
3. With a service-role SQL query, confirm the `auth.users` row and `public.profiles` row are
   gone, the user's listings/saves/messages/reviews/reports/notifications are gone, and
   `listing_events.user_id` / `admin_audit_log.admin_id` rows that referenced the user are `NULL`.
4. Upload a file under `{userId}/…` in `avatars` and `listing-photos`, delete the account, and
   confirm both folders are empty in Supabase Storage.
5. Confirm the auth email/password no longer signs in, and any existing sessions are rejected.

## 7. Known limitations / follow-ups

- Deletion is immediate and irreversible; there is no grace-period queue or email confirmation
  step (the typed `DELETE` confirmation is the safeguard).
- Storage cleanup is best-effort, not transactional with the database delete (see §4), and it is
  not exercised by the automated suite because the E2E fixture users have no uploads.
- The real React UI signup path is exercised by Playwright when staging's hourly email budget has
  room; when the cap is reached the test verifies the rate-limit message, then uses admin-API
  provisioning and an admin-generated signup token to keep the rest of the journey covered.
- If a failure in step 6 leaves the user unable to delete, support can run the same steps
  manually with the service role: remove `{userId}/…` objects in both buckets, then call the
  Admin API `deleteUser(userId)`.
