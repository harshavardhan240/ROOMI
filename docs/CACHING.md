# Caching and revalidation

Roomi caches only public listing data. Anything tied to the signed-in viewer is
read on every request with the cookie-aware Supabase server client.

## Shared public cache

| Piece | Where | Key / scope | Tag | Revalidate |
| --- | --- | --- | --- | --- |
| Browse results + `/api/listings` | `web/src/lib/listings-cache.ts` (`getListingPage`) | `listings-search` + JSON filters + cursor | `listings` | 60 s |
| Listing detail payload | `web/src/lib/listing-detail-cache.ts` (`getListingDetail`) | `listing-detail` + listing id | `listings` | 60 s |

- Constants live in `web/src/lib/listings-filters.ts` (`LISTINGS_CACHE_TAG = 'listings'`,
  `LISTINGS_CACHE_REVALIDATE_SECONDS = 60`).
- Both cached loaders use `unstable_cache` with a cookie-free anonymous Supabase
  client (`getAnonClient()`), so RLS still runs as the anonymous role and a user
  session can never leak into a shared cache entry.
- Listing detail queries `listings_with_stats` for `status = 'approved'` and
  `is_demo = false`, then loading up to 24 rows from `listing_photos` ordered by
  `display_order` and `created_at`. Missing photos fall back to deterministic
  artwork.
- `getListingDetail` is wrapped in React `cache()` so `generateMetadata()` and
  the page body share one lookup per request. Invalid UUID-shaped ids short-circuit
  before touching the cache.

## Viewer-specific data (never cached)

The public detail shell (title, gallery, price, description, JSON-LD) renders
synchronously from the cached payload. Viewer-specific pieces stream in through
small `<Suspense>` slots with layout-matched skeleton fallbacks:

- `SaveSlot` – saved state for the signed-in student (`saved_listings`),
- `InquirySlot` – the viewer's latest inquiry and legacy enquiry for the room,
- `ReviewsSlot` – the viewer's own review plus the latest 30 public reviews,
- `ReportSlot` / `ViewLoggerSlot` – student-only report link and view logging.

Those slots share one per-request `cache()`d `getRoomViewerState()` lookup so the
auth check and viewer queries run once per request, never across requests.

There is intentionally **no** `web/src/app/listings/[id]/loading.tsx`. A route
`loading.tsx` (or awaiting viewer data before returning JSX) would start
streaming with HTTP 200 before `notFound()` runs, so invalid, deleted, pending or
hidden listing ids would lose their real 404 status. The page awaits the cached
public listing first, calls `notFound()` if it is missing, and only then renders
the shell. Segment files `error.tsx` and `not-found.tsx` handle failures and
missing rooms; `web/src/app/listings/[id]/layout.tsx` supplies the segment's
"Room not found" metadata fallback while `page.tsx`'s `generateMetadata()`
overrides it for valid listings.

The root `opengraph-image.tsx` route is statically generated at build time and
serves as the social image fallback when a listing has no uploaded photo.

## Invalidation

Mutations call both `revalidatePath('/', 'layout')` and a targeted cache tag
invalidation:

- **Server Actions** that change listings, photos, availability, reviews,
  reports, admin decisions, owner replies, or inquiry state call
  `updateTag('listings')` (Next.js 16 read-your-writes invalidation).
- **Route handlers / webhooks** (for example the Razorpay webhook) call
  `revalidateTag('listings', { expire: 0 })`.
- Inquiry events invalidate the tag as well: submitting a new inquiry
  (`submitInquiryAction`) and changing its status (`updateInquiryStatusAction`)
  refresh listing stats/derived views.
- Avatar and profile edits do not need to bust the `listings` tag; owner/tenant
  names on dashboards come from uncached `public_profiles` requests.

When adding new public listing reads, wrap them in `unstable_cache` with the
`listings` tag and keep owner contact/private fields out of the selected columns.
