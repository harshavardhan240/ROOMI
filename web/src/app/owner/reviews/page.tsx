import type { Metadata } from 'next'
import Link from 'next/link'
import { MessageSquareReply, Star } from 'lucide-react'

import { FeedbackMessage } from '@/components/dashboard/feedback'
import { Pagination } from '@/components/dashboard/pagination'
import {
  OwnerReviewReplyForm,
  ReportReviewForm,
} from '@/components/dashboard/review-forms'
import { Stars } from '@/components/dashboard/stars'
import {
  DashboardPageHeader,
  EmptyState,
  Panel,
  SectionError,
} from '@/components/dashboard/ui'
import { requireRole } from '@/lib/auth/session'
import {
  DASHBOARD_PAGE_SIZE,
  firstValue,
  pageRange,
  parsePage,
  readFeedback,
} from '@/lib/dashboard'
import { formatDate } from '@/lib/format'

export const metadata: Metadata = {
  title: 'Reviews',
  description: 'Reviews students left for your rooms. Reply publicly or report abusive reviews.',
}

interface OwnerListingRef {
  id: string
  title: string
  area: string
}

interface OwnerReviewRow {
  id: string
  listing_id: string
  rating: number
  comment: string | null
  owner_reply: string | null
  is_flagged: boolean
  created_at: string
}

export default async function OwnerReviewsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase, user } = await requireRole('owner', '/owner/reviews')
  const page = parsePage(firstValue(params.page))
  const { from, to } = pageRange(page, DASHBOARD_PAGE_SIZE)

  const feedback = readFeedback(params, {
    success: {
      'review-updated': 'Review updated.',
    },
    error: {
      'not-found': 'That review could not be found for your listings.',
    },
  })

  const { data: listingsData, error: listingsError } = await supabase
    .from('listings')
    .select('id, title, area')
    .eq('owner_id', user.id)
    .order('created_at', { ascending: false })
    .limit(200)

  const listings = (listingsData ?? []) as OwnerListingRef[]
  const listingsById = new Map(listings.map((listing) => [listing.id, listing]))
  const listingIds = listings.map((listing) => listing.id)

  let reviews: OwnerReviewRow[] = []
  let total = 0
  let reviewsError = false

  if (!listingsError && listingIds.length > 0) {
    const {
      data: reviewsData,
      error,
      count,
    } = await supabase
      .from('reviews')
      .select('id, listing_id, rating, comment, owner_reply, is_flagged, created_at', {
        count: 'exact',
      })
      .in('listing_id', listingIds)
      .order('created_at', { ascending: false })
      .range(from, to)

    if (error) {
      console.error('[owner/reviews] reviews query failed:', error.code)
      reviewsError = true
    } else {
      reviews = (reviewsData ?? []) as OwnerReviewRow[]
      total = count ?? 0
    }
  }

  const failed = Boolean(listingsError) || reviewsError
  const totalPages = Math.max(1, Math.ceil(total / DASHBOARD_PAGE_SIZE))

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="Reviews"
        title={
          <>
            What students are <em className="italic text-accent">saying.</em>
          </>
        }
        description="Read feedback on your rooms, reply publicly to build trust and report reviews that are abusive or break Roomi rules. Reviewer identities stay private."
      />

      <FeedbackMessage feedback={feedback} />

      {failed ? (
        <SectionError>
          We could not load your reviews right now. Refresh the page to try again.
        </SectionError>
      ) : listingIds.length === 0 || total === 0 ? (
        <EmptyState
          icon={<Star className="size-5" aria-hidden />}
          title="No reviews yet"
          description="Students can review a room after they contact you or move in. When they do, their review will show up here so you can reply publicly or report abuse."
          action={
            <Link
              href="/owner/listings"
              className="inline-flex min-h-11 items-center rounded-full border border-foreground/25 px-5 py-2.5 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
            >
              Back to my listings
            </Link>
          }
        />
      ) : (
        <>
          <p className="text-sm text-muted" aria-live="polite">
            <span className="font-display text-xl font-medium text-foreground">{total}</span>{' '}
            review{total === 1 ? '' : 's'} across your listings
          </p>
          <ul className="space-y-4">
            {reviews.map((review) => {
              const listing = listingsById.get(review.listing_id)
              return (
                <li key={review.id}>
                  <Panel as="article">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-accent">
                          {listing ? (
                            <Link
                              href={`/owner/listings/${listing.id}`}
                              className="hover:text-accent-strong"
                            >
                              {listing.title}
                            </Link>
                          ) : (
                            'Your listing'
                          )}
                          {listing?.area ? ` · ${listing.area}` : ''}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          <Stars
                            rating={review.rating}
                            label={`${review.rating} out of 5 stars`}
                          />
                          <span className="text-[11px] text-muted">
                            Verified student · {formatDate(review.created_at)}
                          </span>
                          {review.is_flagged ? (
                            <span className="rounded-full border border-warning/35 bg-warning/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-warning">
                              Under Roomi review
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    {review.comment ? (
                      <p className="mt-3 whitespace-pre-line text-sm leading-7 text-foreground/85">
                        {review.comment}
                      </p>
                    ) : (
                      <p className="mt-3 text-sm italic leading-7 text-muted">
                        This student left a rating without written feedback.
                      </p>
                    )}

                    {review.owner_reply ? (
                      <div className="mt-4 rounded-2xl border-l-2 border-accent/50 bg-accent/[0.06] px-4 py-3">
                        <p className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
                          <MessageSquareReply className="size-3" aria-hidden />
                          Your public reply
                        </p>
                        <p className="mt-1.5 whitespace-pre-line text-xs leading-6 text-foreground/80">
                          {review.owner_reply}
                        </p>
                      </div>
                    ) : null}

                    <div className="mt-4 border-t border-foreground/10 pt-4">
                      <OwnerReviewReplyForm reviewId={review.id} reply={review.owner_reply} />
                      <ReportReviewForm reviewId={review.id} />
                    </div>
                  </Panel>
                </li>
              )
            })}
          </ul>
          <Pagination
            page={Math.min(page, totalPages)}
            totalPages={totalPages}
            makeHref={(target) =>
              target > 1 ? `/owner/reviews?page=${target}` : '/owner/reviews'
            }
            ariaLabel="Reviews pagination"
          />
        </>
      )}
    </div>
  )
}
