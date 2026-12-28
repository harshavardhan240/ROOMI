import type { Metadata } from 'next'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Copy,
  Eye,
  EyeOff,
  PencilLine,
  Plus,
  Star,
  Trash2,
} from 'lucide-react'
import { LISTING_STATUSES, type ListingStatus } from '@roomi/shared'

import {
  deleteListingAction,
  duplicateListingAction,
  toggleListingAvailabilityAction,
} from '@/actions/listings'
import { FeedbackMessage } from '@/components/dashboard/feedback'
import { ConfirmSubmitButton, SubmitButton } from '@/components/dashboard/form-controls'
import { ListingPhoto } from '@/components/dashboard/listing-tile'
import { Pagination } from '@/components/dashboard/pagination'
import {
  ActionLink,
  DashboardPageHeader,
  EmptyState,
  Panel,
  Pill,
  SectionError,
  type Tone,
} from '@/components/dashboard/ui'
import { FormMessage } from '@/components/ui/form-message'
import { requireRole } from '@/lib/auth/session'
import {
  DASHBOARD_PAGE_SIZE,
  firstValue,
  pageRange,
  parsePage,
  readFeedback,
} from '@/lib/dashboard'
import { OWNER_LISTING_COLUMNS, type OwnerListingRow } from '@/lib/dashboard-data'
import { formatDate, formatRent } from '@/lib/format'

export const metadata: Metadata = {
  title: 'My listings',
  description: 'Manage your Roomi listings: edit, duplicate, toggle availability and track review status.',
}

const STATUS_META: Record<ListingStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  pending: { label: 'In review', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  hidden: { label: 'Hidden', tone: 'neutral' },
}

function isListingStatus(value: string | undefined): value is ListingStatus {
  return Boolean(value && (LISTING_STATUSES as readonly string[]).includes(value))
}

export default async function OwnerListingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase, user } = await requireRole('owner', '/owner/listings')

  const rawStatus = firstValue(params.status)
  const statusFilter: ListingStatus | null = isListingStatus(rawStatus) ? rawStatus : null
  const page = parsePage(firstValue(params.page))
  const { from, to } = pageRange(page, DASHBOARD_PAGE_SIZE)

  const feedback = readFeedback(params, {
    success: {
      deleted: 'Listing deleted along with its photos.',
      availability: 'Listing availability updated.',
      'enquiry-updated': 'Enquiry status updated.',
    },
    error: {
      delete: 'We could not delete that listing. Please try again.',
      'delete-status': 'Approved or hidden listings cannot be deleted. Mark it unavailable instead.',
      'not-found': 'That listing could not be found for your account.',
      duplicate: 'We could not duplicate that listing. Please try again.',
      invalid: 'That listing action was not valid. Please try again.',
      update: 'We could not update that listing. Please try again.',
    },
  })

  let query = supabase
    .from('listings')
    .select(OWNER_LISTING_COLUMNS, { count: 'exact' })
    .eq('owner_id', user.id)
  if (statusFilter) query = query.eq('status', statusFilter)

  const [listingsResult, countsResult] = await Promise.all([
    query
      .order('updated_at', { ascending: false })
      .range(from, to),
    supabase.from('listings').select('status').eq('owner_id', user.id).limit(500),
  ])

  const listings = (listingsResult.data ?? []) as unknown as OwnerListingRow[]
  const total = listingsResult.count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / DASHBOARD_PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)

  const counts = new Map<string, number>()
  for (const row of (countsResult.data ?? []) as Array<{ status: string }>) {
    counts.set(row.status, (counts.get(row.status) ?? 0) + 1)
  }
  const allCount = Array.from(counts.values()).reduce((sum, value) => sum + value, 0)

  const makeHref = (targetStatus: ListingStatus | null, targetPage = 1) => {
    const next = new URLSearchParams()
    if (targetStatus) next.set('status', targetStatus)
    if (targetPage > 1) next.set('page', String(targetPage))
    const queryString = next.toString()
    return queryString ? `/owner/listings?${queryString}` : '/owner/listings'
  }

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="My listings"
        title={
          <>
            Every room you <em className="italic text-accent">put on Roomi.</em>
          </>
        }
        description="Track review status, keep vacancy counts accurate and edit details whenever something changes. Approved listings that are edited go back to Roomi for re-approval before they are public again."
        actions={
          <ActionLink href="/owner/listings/new">
            <Plus className="size-4" aria-hidden />
            Add a listing
          </ActionLink>
        }
      />

      {firstValue(params.draft) === '1' ? (
        <FormMessage tone="success">
          Draft saved. Finish the listing whenever you are ready and submit it for review.
        </FormMessage>
      ) : null}
      {firstValue(params.submitted) === '1' ? (
        <FormMessage tone="success">
          Listing submitted for review. Roomi will check it before it becomes visible to students.
        </FormMessage>
      ) : null}

      <FeedbackMessage feedback={feedback} />

      <FormMessage tone="info">
        Editing an approved listing sends it back to Roomi for re-approval. While it is being
        reviewed, students will not see it in Scout or their feed.
      </FormMessage>

      <nav aria-label="Filter listings by status" className="flex flex-wrap gap-2">
        <Link
          href={makeHref(null)}
          aria-current={statusFilter === null ? 'page' : undefined}
          className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
            statusFilter === null
              ? 'border-accent/60 bg-accent/15 text-accent-strong'
              : 'border-foreground/15 bg-background/40 text-muted hover:border-foreground/30 hover:text-foreground'
          }`}
        >
          All
          <span className="rounded-full bg-background/60 px-2 py-0.5 text-[10px]">{allCount}</span>
        </Link>
        {LISTING_STATUSES.map((status) => {
          const meta = STATUS_META[status]
          const active = statusFilter === status
          return (
            <Link
              key={status}
              href={makeHref(status)}
              aria-current={active ? 'page' : undefined}
              className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                active
                  ? 'border-accent/60 bg-accent/15 text-accent-strong'
                  : 'border-foreground/15 bg-background/40 text-muted hover:border-foreground/30 hover:text-foreground'
              }`}
            >
              {meta.label}
              <span className="rounded-full bg-background/60 px-2 py-0.5 text-[10px]">
                {counts.get(status) ?? 0}
              </span>
            </Link>
          )
        })}
      </nav>

      {listingsResult.error ? (
        <SectionError>
          We could not load your listings right now. Refresh the page to try again.
        </SectionError>
      ) : total === 0 ? (
        <EmptyState
          icon={<Plus className="size-5" aria-hidden />}
          title={
            statusFilter
              ? `No ${STATUS_META[statusFilter].label.toLowerCase()} listings`
              : 'No listings yet'
          }
          description={
            statusFilter
              ? 'Try another status filter, or add a new room to get started.'
              : 'Add your first PG, room or flat near campus. It takes a few minutes and Roomi reviews it before students can see it.'
          }
          action={
            <>
              <ActionLink href="/owner/listings/new">
                <Plus className="size-4" aria-hidden />
                Add a listing
              </ActionLink>
              {statusFilter ? (
                <ActionLink href="/owner/listings" variant="secondary">
                  Show all listings
                </ActionLink>
              ) : null}
            </>
          }
        />
      ) : (
        <>
          <ul className="space-y-4">
            {listings.map((listing) => {
              const meta = STATUS_META[listing.status] ?? STATUS_META.draft
              const canDelete =
                listing.status === 'draft' ||
                listing.status === 'pending' ||
                listing.status === 'rejected'
              const canToggle = listing.status !== 'hidden'
              const canEdit = listing.status !== 'hidden'
              const returnTo =
                statusFilter || currentPage > 1
                  ? makeHref(statusFilter, currentPage)
                  : '/owner/listings'
              return (
                <li key={listing.id}>
                  <Panel as="article">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="flex min-w-0 items-start gap-4">
                        <Link
                          href={`/owner/listings/${listing.id}`}
                          className="relative hidden h-24 w-28 shrink-0 overflow-hidden rounded-2xl bg-surface-raised sm:block"
                          aria-label={`Open ${listing.title}`}
                        >
                          <ListingPhoto listing={listing} />
                        </Link>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Pill tone={meta.tone}>{meta.label}</Pill>
                            {listing.is_featured ? (
                              <Pill tone="accent">
                                <Star className="size-3" aria-hidden />
                                Featured
                                {listing.featured_until
                                  ? ` until ${formatDate(listing.featured_until)}`
                                  : ''}
                              </Pill>
                            ) : null}
                            {listing.status === 'approved' ? (
                              <Pill tone={listing.is_available && listing.vacant_beds > 0 ? 'success' : 'warning'}>
                                {listing.is_available && listing.vacant_beds > 0
                                  ? 'Available'
                                  : 'Unavailable'}
                              </Pill>
                            ) : null}
                          </div>
                          <h2 className="mt-3 break-words font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                            {canEdit ? (
                              <Link
                                href={`/owner/listings/${listing.id}`}
                                className="hover:text-accent-strong"
                              >
                                {listing.title}
                              </Link>
                            ) : (
                              listing.title
                            )}
                          </h2>
                          <p className="mt-1 text-xs text-muted">
                            {listing.area} · {listing.type} · {listing.gender}
                          </p>
                          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted">
                            <span>
                              <span className="font-display text-lg font-medium text-foreground">
                                {formatRent(listing.monthly_rent)}
                              </span>{' '}
                              / month
                            </span>
                            <span>Deposit {formatRent(listing.deposit)}</span>
                            <span>
                              {listing.vacant_beds} of {listing.total_beds} bed
                              {listing.total_beds === 1 ? '' : 's'} vacant
                            </span>
                            <span>Updated {formatDate(listing.updated_at)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 lg:max-w-xs lg:justify-end">
                        {canEdit ? (
                          <ActionLink
                            href={`/owner/listings/${listing.id}`}
                            variant="secondary"
                            className="min-h-10 px-4 py-2 text-[11px]"
                          >
                            <PencilLine className="size-3.5" aria-hidden />
                            Edit
                          </ActionLink>
                        ) : null}
                        {listing.status === 'approved' ? (
                          <Link
                            href={`/listings/${listing.id}`}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-foreground/25 px-4 py-2 text-[11px] font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
                          >
                            <Eye className="size-3.5" aria-hidden />
                            View public page
                          </Link>
                        ) : null}
                        <form action={duplicateListingAction}>
                          <input type="hidden" name="listingId" value={listing.id} />
                          <SubmitButton
                            variant="ghost"
                            pendingLabel="Duplicating…"
                            className="min-h-10 px-4 py-2 text-[11px]"
                          >
                            <Copy className="size-3.5" aria-hidden />
                            Duplicate
                          </SubmitButton>
                        </form>
                        {canToggle ? (
                          <form action={toggleListingAvailabilityAction}>
                            <input type="hidden" name="listingId" value={listing.id} />
                            <input
                              type="hidden"
                              name="available"
                              value={listing.is_available ? 'false' : 'true'}
                            />
                            <input type="hidden" name="returnTo" value={returnTo} />
                            <SubmitButton
                              variant="ghost"
                              pendingLabel="Updating…"
                              className="min-h-10 px-4 py-2 text-[11px]"
                            >
                              {listing.is_available ? (
                                <>
                                  <EyeOff className="size-3.5" aria-hidden />
                                  Mark unavailable
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="size-3.5" aria-hidden />
                                  Mark available
                                </>
                              )}
                            </SubmitButton>
                          </form>
                        ) : null}
                        {canDelete ? (
                          <form action={deleteListingAction}>
                            <input type="hidden" name="listingId" value={listing.id} />
                            <input type="hidden" name="returnTo" value={returnTo} />
                            <ConfirmSubmitButton
                              variant="danger"
                              confirmMessage={`Delete “${listing.title}”? Photos and listing data are removed and this cannot be undone.`}
                              className="min-h-10 px-4 py-2 text-[11px]"
                            >
                              <Trash2 className="size-3.5" aria-hidden />
                              Delete
                            </ConfirmSubmitButton>
                          </form>
                        ) : null}
                      </div>
                    </div>

                    {listing.status === 'rejected' ? (
                      <div className="mt-4 rounded-2xl border border-danger/30 bg-danger/[0.08] px-4 py-3">
                        <p className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-danger">
                          <AlertTriangle className="size-3.5" aria-hidden />
                          Roomi asked for changes
                        </p>
                        <p className="mt-1.5 text-sm leading-6 text-foreground/90">
                          {listing.rejection_reason || 'The listing needs a few updates before it can go live.'}
                        </p>
                        <div className="mt-3">
                          <ActionLink
                            href={`/owner/listings/${listing.id}`}
                            className="min-h-10 px-4 py-2 text-[11px]"
                          >
                            <ArrowUpRight className="size-3.5" aria-hidden />
                            Fix and resubmit
                          </ActionLink>
                        </div>
                      </div>
                    ) : null}

                    {listing.status === 'hidden' ? (
                      <p className="mt-4 flex items-start gap-2 rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3 text-xs leading-6 text-muted">
                        <Clock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                        Roomi hid this listing after a report or review. Contact support from your
                        profile if you think this was a mistake.
                      </p>
                    ) : null}
                  </Panel>
                </li>
              )
            })}
          </ul>
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            makeHref={(target) => makeHref(statusFilter, target)}
            ariaLabel="My listings pagination"
          />
        </>
      )}
    </div>
  )
}
