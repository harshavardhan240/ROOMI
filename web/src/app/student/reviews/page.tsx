import type { Metadata } from 'next'
import Link from 'next/link'
import { MessageSquare, PencilLine, Star, Trash2 } from 'lucide-react'

import { deleteReviewAction } from '@/actions/student'
import { FeedbackMessage } from '@/components/dashboard/feedback'
import { ConfirmSubmitButton } from '@/components/dashboard/form-controls'
import { Pagination } from '@/components/dashboard/pagination'
import { EditReviewForm } from '@/components/dashboard/review-forms'
import { Stars } from '@/components/dashboard/stars'
import {
  ActionLink,
  DashboardPageHeader,
  EmptyState,
  Panel,
  SectionError,
  buttonClass,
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
  title: 'My reviews',
  description: 'Edit or delete the reviews you wrote for rooms you contacted or lived in.',
}

interface ReviewListing {
  id: string
  title: string
  area: string
}

interface MyReviewRow {
  id: string
  listing_id: string
  rating: number
  comment: string | null
  owner_reply: string | null
  created_at: string
  listings: ReviewListing | ReviewListing[] | null
}

export default async function StudentReviewsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase, user } = await requireRole('student', '/student/reviews')
  const page = parsePage(firstValue(params.page))
  const { from, to } = pageRange(page, DASHBOARD_PAGE_SIZE)

  const feedback = readFeedback(params, {
    success: { deleted: 'Review deleted.' },
    error: {
      invalid: 'That review could not be found.',
      delete: 'We could not delete your review. Please try again.',
    },
  })

  const { data, error, count } = await supabase
    .from('reviews')
    .select(
      'id, listing_id, rating, comment, owner_reply, created_at, listings(id, title, area)',
      { count: 'exact' },
    )
    .eq('reviewer_id', user.id)
    .order('created_at', { ascending: false })
    .range(from, to)

  const rows = (data ?? []) as unknown as MyReviewRow[]
  const total = count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / DASHBOARD_PAGE_SIZE))

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="My reviews"
        title={
          <>
            Your honest <em className="italic text-accent">room notes.</em>
          </>
        }
        description="Reviews help other students choose safely. Edit or delete the ones you wrote at any time. You can review a room only after contacting the owner or living there."
        actions={
          <ActionLink href="/student/enquiries" variant="secondary">
            <MessageSquare className="size-4" aria-hidden />
            Rooms I contacted
          </ActionLink>
        }
      />

      <FeedbackMessage feedback={feedback} />

      {error ? (
        <SectionError>
          We could not load your reviews right now. Refresh the page to try again.
        </SectionError>
      ) : total === 0 ? (
        <EmptyState
          icon={<Star className="size-5" aria-hidden />}
          title="You have not written a review yet"
          description="After you contact an owner or live in a room, open that room and share your experience. Your review will appear here so you can edit or delete it later."
          action={
            <ActionLink href="/student/enquiries">
              <MessageSquare className="size-4" aria-hidden />
              Go to my enquiries
            </ActionLink>
          }
        />
      ) : (
        <>
          <ul className="space-y-4">
            {rows.map((row) => {
              const listing = Array.isArray(row.listings) ? row.listings[0] : row.listings
              return (
                <li key={row.id}>
                  <Panel as="article">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h2 className="break-words font-display text-xl font-medium leading-tight tracking-[-0.02em]">
                          {listing ? (
                            <Link
                              href={`/listings/${listing.id}`}
                              className="hover:text-accent-strong"
                            >
                              {listing.title}
                            </Link>
                          ) : (
                            'This room is no longer public'
                          )}
                        </h2>
                        <div className="mt-2 flex flex-wrap items-center gap-3">
                          <Stars rating={row.rating} label={`You rated ${row.rating} out of 5`} />
                          <span className="text-[11px] text-muted">
                            Reviewed {formatDate(row.created_at)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {row.comment ? (
                      <p className="mt-3 whitespace-pre-line text-sm leading-7 text-foreground/85">
                        {row.comment}
                      </p>
                    ) : null}

                    {row.owner_reply ? (
                      <div className="mt-4 rounded-2xl border-l-2 border-accent/50 bg-accent/[0.06] px-4 py-3">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-accent">
                          Owner replied
                        </p>
                        <p className="mt-1.5 whitespace-pre-line text-xs leading-6 text-foreground/80">
                          {row.owner_reply}
                        </p>
                      </div>
                    ) : null}

                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      <details className="min-w-0 flex-1 basis-full sm:basis-auto">
                        <summary className={buttonClass('secondary', 'cursor-pointer list-none')}>
                          <PencilLine className="size-3.5" aria-hidden />
                          Edit review
                        </summary>
                        <EditReviewForm
                          reviewId={row.id}
                          rating={row.rating}
                          comment={row.comment ?? ''}
                          onDoneHref="/student/reviews"
                        />
                      </details>
                      <form action={deleteReviewAction}>
                        <input type="hidden" name="reviewId" value={row.id} />
                        <input type="hidden" name="returnTo" value="/student/reviews" />
                        <ConfirmSubmitButton
                          variant="danger"
                          confirmMessage="Delete this review? This cannot be undone."
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                          Delete review
                        </ConfirmSubmitButton>
                      </form>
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
              target > 1 ? `/student/reviews?page=${target}` : '/student/reviews'
            }
            ariaLabel="Reviews pagination"
          />
        </>
      )}
    </div>
  )
}
