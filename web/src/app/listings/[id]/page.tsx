import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense, cache } from 'react'
import {
  ArrowLeft,
  Bath,
  BedDouble,
  Building2,
  CheckCircle2,
  Flag,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react'
import {
  AMENITIES,
  LISTING_TYPE_LABELS,
  isOpenInquiryStatus,
  type InquiryStatus,
} from '@roomi/shared/constants'

import { FeedbackMessage } from '@/components/dashboard/feedback'
import { listingArtVariant } from '@/components/dashboard/listing-tile'
import { CreateReviewForm } from '@/components/dashboard/review-forms'
import { Stars } from '@/components/dashboard/stars'
import { ViewLogger } from '@/components/dashboard/view-logger'
import { InquiryCta } from '@/components/listings/inquiry-cta'
import { ListingGallery } from '@/components/listings/listing-gallery'
import { ListingSaveButton } from '@/components/listings/listing-save-button'
import { FormMessage } from '@/components/ui/form-message'
import { getViewer } from '@/lib/auth/session'
import { readFeedback } from '@/lib/dashboard'
import { formatDate, formatRent } from '@/lib/format'
import { listingDetailBadges } from '@/lib/listing-badges'
import {
  amenityLabel,
  buildListingJsonLd,
  buildListingMetadata,
  buildMissingListingMetadata,
  listingDistanceLabel,
  listingRatingLabel,
  serializeJsonLd,
  topListingAmenities,
  type ListingDetail,
} from '@/lib/listing-detail'
import { getListingDetail } from '@/lib/listing-detail-cache'
import type { InquirySummary } from '@/lib/inquiry'
import { SAFETY_TIPS } from '@/lib/safety-tips'
import { createClient } from '@/lib/supabase/server'

interface DetailPageProps {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export async function generateMetadata({ params }: DetailPageProps): Promise<Metadata> {
  const { id } = await params
  const listing = await getListingDetail(id)
  if (!listing) return buildMissingListingMetadata()
  return buildListingMetadata(listing)
}

/**
 * Public listing detail. The cached public payload is resolved on the server
 * first so invalid/deleted/non-approved ids return a real HTTP 404 before any
 * streaming starts. Everything a visitor, crawler or first paint needs (title,
 * gallery, price, description, JSON-LD) renders in the initial HTML; only
 * viewer-specific slots (save heart, inquiry form, review tools, report link)
 * stream in behind small Suspense boundaries.
 */
export default async function ListingDetailPage({ params, searchParams }: DetailPageProps) {
  const [{ id }, query] = await Promise.all([params, searchParams])
  const listing = await getListingDetail(id)
  if (!listing) notFound()

  return <ListingDetailContent listing={listing} query={query} />
}

interface ReviewRow {
  id: string
  rating: number
  comment: string | null
  owner_reply: string | null
  created_at: string
}

interface MyInquiryRow {
  id: string
  status: string
  message: string
  created_at: string
}

interface RoomViewerState {
  viewer: Awaited<ReturnType<typeof getViewer>>
  saved: boolean
  myInquiry: MyInquiryRow | null
  legacyEnquiry: { status: string } | null
  myReviewId: string | null
}

/**
 * Viewer-specific listing state, deduplicated across all Suspense slots in a
 * single request. Never cached across requests (cookie-aware client only).
 */
const getRoomViewerState = cache(async (listingId: string): Promise<RoomViewerState> => {
  const viewer = await getViewer()
  const isStudent = viewer?.role === 'student'
  const supabase = await createClient()

  const [savedResult, inquiryResult, enquiryResult, myReviewResult] = await Promise.all([
    isStudent && viewer
      ? supabase
          .from('saved_listings')
          .select('listing_id')
          .eq('user_id', viewer.id)
          .eq('listing_id', listingId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    isStudent && viewer
      ? supabase
          .from('inquiries')
          .select('id, status, message, created_at')
          .eq('listing_id', listingId)
          .eq('tenant_id', viewer.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle<MyInquiryRow>()
      : Promise.resolve({ data: null, error: null }),
    isStudent && viewer
      ? supabase
          .from('enquiries')
          .select('status')
          .eq('listing_id', listingId)
          .eq('student_id', viewer.id)
          .maybeSingle<{ status: string }>()
      : Promise.resolve({ data: null, error: null }),
    isStudent && viewer
      ? supabase
          .from('reviews')
          .select('id')
          .eq('listing_id', listingId)
          .eq('reviewer_id', viewer.id)
          .maybeSingle<{ id: string }>()
      : Promise.resolve({ data: null, error: null }),
  ])

  return {
    viewer,
    saved: Boolean(savedResult.data),
    myInquiry: (inquiryResult.data ?? null) as MyInquiryRow | null,
    legacyEnquiry: (enquiryResult.data ?? null) as { status: string } | null,
    myReviewId: myReviewResult.data?.id ?? null,
  }
})

const getRecentReviews = cache(
  async (listingId: string): Promise<{ reviews: ReviewRow[]; error: boolean }> => {
    const supabase = await createClient()
    const result = await supabase
      .from('reviews')
      .select('id, rating, comment, owner_reply, created_at')
      .eq('listing_id', listingId)
      .order('created_at', { ascending: false })
      .limit(30)

    return {
      reviews: (result.data ?? []) as ReviewRow[],
      error: Boolean(result.error),
    }
  },
)

function DetailItem({
  icon,
  label,
  value,
}: {
  icon: ReactNode
  label: string
  value: string
}) {
  return (
    <div className="rounded-2xl border border-foreground/10 bg-background/40 p-4">
      <dt className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
        <span className="grid size-9 shrink-0 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
          {icon}
        </span>
        <span>{label}</span>
      </dt>
      <dd className="mt-1 break-words pl-12 text-sm font-medium text-foreground/95">{value}</dd>
    </div>
  )
}

function SaveSlotFallback() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute right-3 top-3 z-10 inline-flex size-11 items-center justify-center rounded-full border border-foreground/20 bg-[#17100d]/80"
    >
      <span className="size-[18px] rounded-full bg-foreground/15 motion-safe:animate-pulse" />
    </span>
  )
}

async function SaveSlot({ listingId, title }: { listingId: string; title: string }) {
  const { viewer, saved } = await getRoomViewerState(listingId)
  return (
    <ListingSaveButton
      listingId={listingId}
      title={title}
      initialSaved={saved}
      viewerRole={viewer?.role ?? null}
      returnTo={`/listings/${listingId}`}
      className="absolute right-3 top-3 z-10"
    />
  )
}

function InquirySlotFallback() {
  return (
    <div
      aria-hidden
      className="rounded-2xl border border-foreground/10 bg-background/40 p-4 motion-safe:animate-pulse"
    >
      <div className="h-3 w-28 rounded-full bg-foreground/10" />
      <div className="mt-3 h-20 rounded-2xl bg-foreground/[0.06]" />
      <div className="mt-3 h-11 rounded-full bg-foreground/[0.08]" />
    </div>
  )
}

async function InquirySlot({
  listingId,
  listingTitle,
  ownerId,
  available,
}: {
  listingId: string
  listingTitle: string
  ownerId: string
  available: boolean
}) {
  const { viewer, myInquiry, legacyEnquiry } = await getRoomViewerState(listingId)
  const isListingOwner = Boolean(viewer && viewer.id === ownerId)
  const openInquiry: InquirySummary | null =
    myInquiry && isOpenInquiryStatus(myInquiry.status)
      ? {
          id: myInquiry.id,
          status: myInquiry.status as InquiryStatus,
          message: myInquiry.message,
          createdAt: myInquiry.created_at,
        }
      : null

  return (
    <>
      <InquiryCta
        listingId={listingId}
        listingTitle={listingTitle}
        available={available}
        viewerRole={viewer?.role ?? null}
        isListingOwner={isListingOwner}
        openInquiry={openInquiry}
      />
      {viewer?.role === 'student' && legacyEnquiry && !openInquiry ? (
        <p className="mt-3 text-[11px] leading-5 text-muted">
          You contacted this owner earlier through Roomi.{' '}
          <Link
            href="/student/enquiries"
            className="underline underline-offset-4 hover:text-foreground"
          >
            View earlier enquiries
          </Link>
        </p>
      ) : null}
    </>
  )
}

async function ViewLoggerSlot({ listingId }: { listingId: string }) {
  const viewer = await getViewer()
  return viewer?.role === 'student' ? <ViewLogger listingId={listingId} /> : null
}

function ReviewsSlotFallback() {
  return (
    <div aria-hidden className="mt-5 space-y-4 motion-safe:animate-pulse">
      <div className="h-24 rounded-2xl border border-foreground/10 bg-background/40" />
      <div className="h-24 rounded-2xl border border-foreground/10 bg-background/40" />
    </div>
  )
}

async function ReviewsSlot({
  listingId,
  reviewCount,
}: {
  listingId: string
  reviewCount: number
}) {
  const [{ viewer, myInquiry, legacyEnquiry, myReviewId }, { reviews, error }] =
    await Promise.all([getRoomViewerState(listingId), getRecentReviews(listingId)])
  const isStudent = viewer?.role === 'student'
  // Reviews unlock after any inquiry (open or closed) or a legacy lead entry.
  const hasInquiryForReview = Boolean(myInquiry || legacyEnquiry)

  return (
    <>
      {isStudent && viewer ? (
        <div className="mt-6 rounded-2xl border border-foreground/10 bg-background/40 p-4 sm:p-5">
          {myReviewId ? (
            <FormMessage tone="info">
              You reviewed this room.{' '}
              <Link
                href="/student/reviews"
                className="font-semibold text-accent-strong underline underline-offset-4 hover:text-foreground"
              >
                Edit or delete your review
              </Link>
              .
            </FormMessage>
          ) : hasInquiryForReview ? (
            <>
              <h3 className="font-display text-xl font-medium leading-tight">
                Share your experience
              </h3>
              <p className="mt-1.5 text-xs text-muted">
                Your review helps other students choose safely.
              </p>
              <div className="mt-4">
                <CreateReviewForm listingId={listingId} />
              </div>
            </>
          ) : (
            <FormMessage tone="info">
              <span className="inline-flex items-start gap-2">
                <MessageSquare className="mt-1 size-4 shrink-0" aria-hidden />
                <span>
                  Send an inquiry first to unlock reviews. Once you have inquired or lived here, you
                  can share your experience.
                </span>
              </span>
            </FormMessage>
          )}
        </div>
      ) : null}

      {error ? (
        <FormMessage className="mt-5">
          Reviews could not be loaded right now. Please refresh the page.
        </FormMessage>
      ) : reviews.length === 0 ? (
        <p className="mt-5 rounded-2xl border border-dashed border-foreground/20 bg-background/35 px-4 py-6 text-sm text-muted">
          No student reviews yet. If you visit this room, come back and help the next student.
        </p>
      ) : (
        <>
          <ul className="mt-5 space-y-4">
            {reviews.map((review) => (
              <li
                key={review.id}
                className="rounded-2xl border border-foreground/10 bg-background/40 p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <Stars rating={review.rating} />
                    <span className="text-xs font-medium text-foreground/85">
                      Verified student
                    </span>
                  </div>
                  <span className="text-[11px] text-muted">{formatDate(review.created_at)}</span>
                </div>
                {review.comment ? (
                  <p className="mt-3 whitespace-pre-line break-words text-sm leading-7 text-foreground/85">
                    {review.comment}
                  </p>
                ) : null}
                {review.owner_reply ? (
                  <div className="mt-3 rounded-2xl border-l-2 border-accent/50 bg-accent/[0.06] px-4 py-3">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
                      Owner replied
                    </p>
                    <p className="mt-1.5 whitespace-pre-line break-words text-xs leading-6 text-foreground/80">
                      {review.owner_reply}
                    </p>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
          {reviewCount > reviews.length ? (
            <p className="mt-4 text-[11px] text-muted">
              Showing the latest {reviews.length} of {reviewCount} reviews.
            </p>
          ) : null}
        </>
      )}
    </>
  )
}

async function ReportSlot({ listingId }: { listingId: string }) {
  const viewer = await getViewer()
  if (viewer?.role !== 'student') return null

  return (
    <section className="rounded-[1.75rem] border border-foreground/10 bg-surface/85 p-5 sm:p-6">
      <h2 className="font-display text-xl font-medium leading-tight tracking-[-0.02em]">
        Something wrong?
      </h2>
      <p className="mt-2 text-xs leading-6 text-muted">
        Report fake photos, wrong rent or suspicious behaviour. Roomi reviews every report.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link
          href={`/student/safety?listing=${listingId}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-danger/35 bg-danger/10 px-4 py-2.5 text-xs font-semibold text-danger transition-colors hover:border-danger hover:bg-danger/15"
        >
          <Flag className="size-3.5" aria-hidden />
          Report this listing
        </Link>
      </div>
    </section>
  )
}

function ListingDetailContent({
  listing,
  query,
}: {
  listing: ListingDetail
  query: Record<string, string | string[] | undefined>
}) {
  const available = listing.available
  const badges = listingDetailBadges({
    available,
    isFeatured: listing.isFeatured,
    isVerified: listing.isVerified,
    type: listing.type,
    gender: listing.gender,
  })
  const ratingLabel = listingRatingLabel(listing)
  const topAmenities = topListingAmenities(listing.amenities, 3)
  const typeLabel = LISTING_TYPE_LABELS[listing.type] ?? listing.type
  const occupancy = listing.occupancy
  const surroundings = listing.surroundings
  const allAmenities = AMENITIES.filter((amenity) => listing.amenities.includes(amenity.key))

  const feedback = readFeedback(query, {
    success: {
      saved: 'Room saved. Compare it with others from your Saved rooms.',
      removed: 'Room removed from your saved list.',
    },
    error: {
      invalid: 'That action could not be completed. Please try again.',
      unavailable: 'This room is no longer available to save.',
      save: 'We could not save this room. Please try again.',
      remove: 'We could not remove this room. Please try again.',
    },
  })

  return (
    <div className="relative overflow-hidden pb-24 pt-24 sm:pt-32">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildListingJsonLd(listing)) }}
      />
      <Suspense fallback={null}>
        <ViewLoggerSlot listingId={listing.id} />
      </Suspense>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem] bg-[radial-gradient(ellipse_at_18%_0%,rgba(232,117,87,0.16),transparent_58%)]"
      />

      <div className="mx-auto w-full max-w-[1160px] px-4 sm:px-8">
        <Link
          href="/listings"
          className="inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-muted transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back to listings
        </Link>

        <FeedbackMessage feedback={feedback} />

        <article className="mt-4">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-start">
            <section aria-label="Room photos" className="relative min-w-0">
              <ListingGallery
                title={listing.title}
                photos={listing.photos}
                artVariant={listingArtVariant(listing.id)}
                badges={badges}
                ratingLabel={ratingLabel}
                reviewCount={listing.reviewCount}
              />
              <Suspense fallback={<SaveSlotFallback />}>
                <SaveSlot listingId={listing.id} title={listing.title} />
              </Suspense>
            </section>

            <aside className="min-w-0 rounded-[2rem] border border-foreground/10 bg-surface/85 p-5 shadow-[0_28px_80px_-48px_rgba(0,0,0,0.9)] sm:p-7">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-accent">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3" aria-hidden />
                  {listing.area}
                </span>
                <span className="text-muted/70">·</span>
                <span className="text-muted">{typeLabel}</span>
                <span className="text-muted/70">·</span>
                <span className="text-muted">{listing.gender}</span>
              </div>
              <h1 className="mt-3 text-balance font-display text-[clamp(1.9rem,4vw,2.75rem)] font-medium leading-[1.02] tracking-[-0.035em]">
                {listing.title}
              </h1>

              <div className="mt-4 flex flex-wrap items-end gap-x-2 gap-y-1">
                <p className="font-display text-4xl font-medium leading-none tracking-[-0.04em] text-foreground">
                  {formatRent(listing.monthlyRent)}
                </p>
                <span className="text-sm text-muted">/ month</span>
                <span className="ml-auto text-sm text-muted">
                  Deposit {formatRent(listing.deposit)}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted">
                {ratingLabel !== null ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground/20 bg-[#17100d]/85 px-2.5 py-1 text-[11px] font-semibold text-foreground">
                    <Star className="size-3 fill-accent text-accent" aria-hidden />
                    {ratingLabel}
                    <span className="font-normal text-muted">
                      ({listing.reviewCount} {listing.reviewCount === 1 ? 'review' : 'reviews'})
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full border border-foreground/20 bg-[#17100d]/85 px-2.5 py-1 text-[11px] font-semibold text-foreground">
                    New
                  </span>
                )}
                {available ? (
                  <span className="inline-flex items-center gap-1.5">
                    <BedDouble className="size-3.5 text-accent" aria-hidden />
                    {listing.vacantBeds} {listing.vacantBeds === 1 ? 'bed' : 'beds'} open
                  </span>
                ) : (
                  <span className="font-medium text-warning">Currently unavailable</span>
                )}
              </div>

              {topAmenities.top.length > 0 ? (
                <ul
                  className="mt-4 flex flex-wrap items-center gap-1.5"
                  aria-label="Top amenities"
                >
                  {topAmenities.top.map((key) => (
                    <li
                      key={key}
                      className="rounded-full border border-foreground/10 bg-foreground/[0.04] px-2.5 py-1 text-[10.5px] text-muted"
                    >
                      {amenityLabel(key)}
                    </li>
                  ))}
                  {topAmenities.extra > 0 ? (
                    <li className="px-1 text-[10.5px] font-medium text-muted">
                      +{topAmenities.extra}
                    </li>
                  ) : null}
                </ul>
              ) : null}

              <dl className="mt-5 grid gap-2.5 sm:grid-cols-2">
                <DetailItem
                  icon={<MapPin className="size-4" aria-hidden />}
                  label="Distance"
                  value={listingDistanceLabel(listing.distanceKm)}
                />
                <DetailItem
                  icon={<Users className="size-4" aria-hidden />}
                  label="Sharing"
                  value={occupancy.length > 0 ? occupancy.join(', ') : 'Not specified'}
                />
              </dl>

              <div className="mt-5 rounded-2xl border border-foreground/10 bg-background/40 p-4 text-xs leading-6 text-muted">
                <p className="inline-flex items-center gap-1.5 font-semibold text-foreground/90">
                  <ShieldCheck className="size-4 text-accent" aria-hidden />
                  Inquiries stay inside Roomi
                </p>
                <p className="mt-1.5">
                  Send the owner a message here. Phone numbers and email addresses are never
                  published on listings, and owners never see your contact details.
                </p>
              </div>

              <div className="mt-5">
                <Suspense fallback={<InquirySlotFallback />}>
                  <InquirySlot
                    listingId={listing.id}
                    listingTitle={listing.title}
                    ownerId={listing.ownerId}
                    available={available}
                  />
                </Suspense>
              </div>
            </aside>
          </div>

          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <div className="min-w-0 space-y-6">
              <section className="rounded-[1.75rem] border border-foreground/10 bg-surface/85 p-5 sm:p-7">
                <h2 className="font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                  About this room
                </h2>
                <p className="mt-4 whitespace-pre-line break-words text-sm leading-7 text-foreground/85">
                  {listing.description}
                </p>
                <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <Building2 className="size-3.5" aria-hidden />
                    Listed {formatDate(listing.createdAt)}
                  </span>
                </div>
                {surroundings.length > 0 ? (
                  <div className="mt-6">
                    <h3 className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted">
                      What&apos;s nearby
                    </h3>
                    <ul className="mt-3 flex flex-wrap gap-2">
                      {surroundings.map((tag) => (
                        <li
                          key={tag}
                          className="rounded-full border border-foreground/15 bg-background/40 px-3.5 py-1.5 text-xs text-foreground/85"
                        >
                          {tag}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </section>

              <section className="rounded-[1.75rem] border border-foreground/10 bg-surface/85 p-5 sm:p-7">
                <h2 className="font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                  Amenities
                </h2>
                {allAmenities.length > 0 ? (
                  <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {allAmenities.map((amenity) => (
                      <li
                        key={amenity.key}
                        className="flex items-center gap-2.5 rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3 text-sm text-foreground/90"
                      >
                        <CheckCircle2 className="size-4 shrink-0 text-success" aria-hidden />
                        {amenity.label}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-muted">
                    The owner did not list any amenities for this room.
                  </p>
                )}

                <h3 className="mt-7 font-display text-xl font-medium leading-tight tracking-[-0.02em]">
                  House rules
                </h3>
                {listing.houseRules ? (
                  <p className="mt-3 whitespace-pre-line break-words text-sm leading-7 text-foreground/85">
                    {listing.houseRules}
                  </p>
                ) : (
                  <p className="mt-3 text-sm text-muted">
                    No house rules were added. Ask the owner before visiting.
                  </p>
                )}

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  {listing.mapsLink ? (
                    <a
                      href={listing.mapsLink}
                      target="_blank"
                      rel="noopener noreferrer nofollow"
                      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/25 px-5 py-2.5 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
                    >
                      <MapPin className="size-3.5" aria-hidden />
                      Open location in Google Maps
                    </a>
                  ) : null}
                  <span className="inline-flex items-center gap-1.5 text-xs text-muted">
                    <Bath className="size-3.5" aria-hidden />
                    Visit in person before paying any deposit.
                  </span>
                </div>
              </section>

              <section
                id="reviews"
                className="rounded-[1.75rem] border border-foreground/10 bg-surface/85 p-5 sm:p-7"
              >
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <h2 className="font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                      Student reviews
                    </h2>
                    <p className="mt-1.5 text-xs leading-5 text-muted">
                      Only students who sent an inquiry or lived here can review this room.
                    </p>
                  </div>
                  {listing.rating !== null && listing.reviewCount > 0 ? (
                    <div className="text-right">
                      <p className="font-display text-3xl font-medium leading-none text-accent-strong">
                        {listing.rating.toFixed(1)}
                      </p>
                      <Stars rating={listing.rating} className="mt-1.5" />
                    </div>
                  ) : null}
                </div>

                <Suspense fallback={<ReviewsSlotFallback />}>
                  <ReviewsSlot listingId={listing.id} reviewCount={listing.reviewCount} />
                </Suspense>
              </section>
            </div>

            <aside className="min-w-0 space-y-6">
              <section className="rounded-[1.75rem] border border-foreground/10 bg-surface/85 p-5 sm:p-6">
                <h2 className="font-display text-xl font-medium leading-tight tracking-[-0.02em]">
                  Visiting safely
                </h2>
                <ul className="mt-4 space-y-3 text-xs leading-6 text-muted">
                  {SAFETY_TIPS.map((tip) => (
                    <li key={tip} className="flex gap-2">
                      <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden />
                      {tip}
                    </li>
                  ))}
                </ul>
              </section>

              <Suspense fallback={null}>
                <ReportSlot listingId={listing.id} />
              </Suspense>
            </aside>
          </div>
        </article>
      </div>
    </div>
  )
}
