import type { Metadata } from 'next'
import Link from 'next/link'
import { AlertTriangle, CheckCircle2, Clock, EyeOff, ShieldCheck, XCircle } from 'lucide-react'
import { LISTING_STATUSES, type ListingStatus } from '@roomi/shared'

import { moderateListingAction } from '@/actions/admin'
import { FeedbackMessage } from '@/components/dashboard/feedback'
import { SubmitButton } from '@/components/dashboard/form-controls'
import { Pagination } from '@/components/dashboard/pagination'
import {
  DashboardPageHeader,
  EmptyState,
  Panel,
  Pill,
  SectionError,
  type Tone,
} from '@/components/dashboard/ui'
import { labelClass } from '@/components/ui/form-field'
import { FormMessage } from '@/components/ui/form-message'
import { requireRole } from '@/lib/auth/session'
import {
  DASHBOARD_PAGE_SIZE,
  firstValue,
  pageRange,
  parsePage,
  readFeedback,
} from '@/lib/dashboard'
import { formatDate, formatRent } from '@/lib/format'
import { hasSupabaseAdminEnv } from '@/lib/env/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const metadata: Metadata = {
  title: 'Admin listings',
  description: 'Review, approve or reject Roomi listings waiting for moderation.',
}

const STATUS_META: Record<ListingStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  pending: { label: 'In review', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  hidden: { label: 'Hidden', tone: 'neutral' },
}

interface AdminListingRow {
  id: string
  owner_id: string
  title: string
  description: string
  area: string
  address: string
  type: string
  gender: string
  monthly_rent: number
  deposit: number
  status: ListingStatus
  rejection_reason: string | null
  is_available: boolean
  vacant_beds: number
  total_beds: number
  created_at: string
  updated_at: string
}

interface OwnerInfo {
  id: string
  full_name: string
  business_name: string | null
  phone: string | null
  id_verification_status: string | null
}

function isListingStatus(value: string | undefined): value is ListingStatus {
  return Boolean(value && (LISTING_STATUSES as readonly string[]).includes(value))
}

export default async function AdminListingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase } = await requireRole('admin', '/admin/listings')

  const rawStatus = firstValue(params.status)
  const statusFilter: ListingStatus | null = isListingStatus(rawStatus) ? rawStatus : null
  const page = parsePage(firstValue(params.page))
  const { from, to } = pageRange(page, DASHBOARD_PAGE_SIZE)

  const feedback = readFeedback(params, {
    success: {
      approved: 'Listing approved and now live for students.',
      rejected: 'Listing rejected. The owner can see your reason and resubmit.',
    },
    error: {
      reason: 'Give the owner a clear rejection reason (at least 5 characters).',
      config: 'Admin actions are unavailable until the server service role key is configured.',
      'not-found': 'That listing could not be found.',
      moderation: 'We could not update that listing. Please try again.',
    },
  })

  let query = supabase
    .from('listings')
    .select(
      'id, owner_id, title, description, area, address, type, gender, monthly_rent, deposit, status, rejection_reason, is_available, vacant_beds, total_beds, created_at, updated_at',
      { count: 'exact' },
    )
  if (statusFilter) query = query.eq('status', statusFilter)

  const [listingsResult, countsResult] = await Promise.all([
    query.order('updated_at', { ascending: false }).range(from, to),
    supabase.from('listings').select('status').limit(2000),
  ])

  const listings = (listingsResult.data ?? []) as unknown as AdminListingRow[]
  const total = listingsResult.count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / DASHBOARD_PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)

  const counts = new Map<string, number>()
  for (const row of (countsResult.data ?? []) as Array<{ status: string }>) {
    counts.set(row.status, (counts.get(row.status) ?? 0) + 1)
  }
  const allCount = Array.from(counts.values()).reduce((sum, value) => sum + value, 0)

  const ownerInfo = new Map<string, OwnerInfo>()
  if (hasSupabaseAdminEnv && listings.length > 0) {
    const ownerIds = Array.from(new Set(listings.map((listing) => listing.owner_id)))
    const admin = createAdminClient()
    const { data } = await admin
      .from('profiles')
      .select('id, full_name, business_name, phone, id_verification_status')
      .in('id', ownerIds)
    for (const profile of (data ?? []) as OwnerInfo[]) ownerInfo.set(profile.id, profile)
  }

  const makeHref = (targetStatus: ListingStatus | null, targetPage = 1) => {
    const next = new URLSearchParams()
    if (targetStatus) next.set('status', targetStatus)
    if (targetPage > 1) next.set('page', String(targetPage))
    const queryString = next.toString()
    return queryString ? `/admin/listings?${queryString}` : '/admin/listings'
  }

  const returnTo = makeHref(statusFilter, currentPage)

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="Admin · Listings"
        title={
          <>
            Moderate every <em className="italic text-accent">room.</em>
          </>
        }
        description="Check new and edited listings before students see them. Approving makes the listing public; rejecting sends your reason back to the owner so they can fix and resubmit."
      />

      <FeedbackMessage feedback={feedback} />

      {!hasSupabaseAdminEnv ? (
        <FormMessage tone="info">
          Moderation decisions need the server service role key configured on this deployment. You
          can review the queue, but approve and reject are unavailable until it is set.
        </FormMessage>
      ) : null}

      <FormMessage tone="info">
        Approving a listing makes it live in Scout immediately. Check photos, rent, deposit and
        location details carefully — editing an approved listing later sends it back to this queue.
      </FormMessage>

      {listingsResult.error ? (
        <SectionError>
          We could not load listings right now. Refresh the page to try again.
        </SectionError>
      ) : (
        <>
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
              <span className="rounded-full bg-background/60 px-2 py-0.5 text-[10px]">
                {allCount}
              </span>
            </Link>
            {LISTING_STATUSES.map((status) => {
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
                  {STATUS_META[status].label}
                  <span className="rounded-full bg-background/60 px-2 py-0.5 text-[10px]">
                    {counts.get(status) ?? 0}
                  </span>
                </Link>
              )
            })}
          </nav>

          {total === 0 ? (
            <EmptyState
              icon={
                statusFilter === 'pending' ? (
                  <CheckCircle2 className="size-5" aria-hidden />
                ) : (
                  <ShieldCheck className="size-5" aria-hidden />
                )
              }
              title={
                statusFilter === 'pending'
                  ? 'Nothing waiting for review'
                  : statusFilter
                    ? `No ${STATUS_META[statusFilter].label.toLowerCase()} listings`
                    : 'No listings yet'
              }
              description={
                statusFilter === 'pending'
                  ? 'When owners submit new or edited listings, they will appear here for approval.'
                  : 'Try another status filter to see listings in a different state.'
              }
              action={
                statusFilter ? (
                  <Link
                    href="/admin/listings"
                    className="inline-flex min-h-11 items-center rounded-full border border-foreground/25 px-5 py-2.5 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
                  >
                    Show all listings
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <>
              <ul className="space-y-4">
                {listings.map((listing) => {
                  const meta = STATUS_META[listing.status] ?? STATUS_META.draft
                  const owner = ownerInfo.get(listing.owner_id)
                  const pending = listing.status === 'pending'
                  return (
                    <li key={listing.id}>
                      <Panel as="article">
                        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Pill tone={meta.tone}>{meta.label}</Pill>
                              {listing.status === 'approved' && listing.is_available ? (
                                <Pill tone="success">Live</Pill>
                              ) : null}
                              {listing.status === 'approved' && !listing.is_available ? (
                                <Pill tone="neutral">Unavailable</Pill>
                              ) : null}
                              {listing.status === 'hidden' ? (
                                <Pill tone="neutral">
                                  <EyeOff className="size-3" aria-hidden />
                                  Hidden
                                </Pill>
                              ) : null}
                            </div>

                            <h2 className="mt-3 break-words font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                              {listing.title}
                            </h2>
                            <p className="mt-1 text-xs text-muted">
                              {listing.type} · {listing.gender} · {listing.area} ·{' '}
                              {listing.address}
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

                            <p className="mt-3 line-clamp-3 text-sm leading-6 text-muted">
                              {listing.description}
                            </p>

                            <div className="mt-3 rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3 text-xs leading-6 text-muted">
                              <span className="font-semibold uppercase tracking-[0.14em] text-foreground/80">
                                Owner
                              </span>
                              {': '}
                              {owner ? (
                                <>
                                  {owner.full_name || 'Owner'}
                                  {owner.business_name ? ` · ${owner.business_name}` : ''}
                                  {owner.phone ? ` · ${owner.phone}` : ''}
                                  {owner.id_verification_status === 'verified'
                                    ? ' · Verified'
                                    : owner.id_verification_status === 'pending'
                                      ? ' · Verification pending'
                                      : ''}
                                </>
                              ) : hasSupabaseAdminEnv ? (
                                'Owner profile not found'
                              ) : (
                                'Hidden until service role is configured'
                              )}
                            </div>

                            {listing.status === 'rejected' && listing.rejection_reason ? (
                              <p className="mt-3 flex items-start gap-2 rounded-2xl border border-danger/30 bg-danger/[0.08] px-4 py-3 text-xs leading-6 text-danger">
                                <AlertTriangle className="mt-1 size-3.5 shrink-0" aria-hidden />
                                <span>
                                  <span className="font-semibold">Previous rejection reason:</span>{' '}
                                  {listing.rejection_reason}
                                </span>
                              </p>
                            ) : null}
                          </div>

                          {pending ? (
                            <div className="w-full shrink-0 space-y-4 rounded-2xl border border-foreground/10 bg-background/40 p-4 lg:w-80">
                              <form action={moderateListingAction} className="space-y-3">
                                <input type="hidden" name="listingId" value={listing.id} />
                                <input type="hidden" name="decision" value="approve" />
                                <input type="hidden" name="returnTo" value={returnTo} />
                                <SubmitButton
                                  pendingLabel="Approving…"
                                  className="w-full"
                                  disabled={!hasSupabaseAdminEnv}
                                >
                                  <CheckCircle2 className="size-3.5" aria-hidden />
                                  Approve listing
                                </SubmitButton>
                                <p className="text-[11px] leading-5 text-muted">
                                  Makes the room visible in Scout right away.
                                </p>
                              </form>

                              <form action={moderateListingAction} className="space-y-3 border-t border-foreground/10 pt-3">
                                <input type="hidden" name="listingId" value={listing.id} />
                                <input type="hidden" name="decision" value="reject" />
                                <input type="hidden" name="returnTo" value={returnTo} />
                                <div>
                                  <label
                                    htmlFor={`reject-reason-${listing.id}`}
                                    className={labelClass}
                                  >
                                    Rejection reason
                                  </label>
                                  <textarea
                                    id={`reject-reason-${listing.id}`}
                                    name="reason"
                                    required
                                    minLength={5}
                                    maxLength={1000}
                                    rows={3}
                                    placeholder="Tell the owner exactly what to fix."
                                    className="mt-2 w-full rounded-2xl border border-foreground/15 bg-background/60 px-4 py-3 text-sm leading-6 text-foreground placeholder:text-muted/60 focus:border-accent"
                                  />
                                  <p className="mt-1.5 text-[11px] leading-5 text-muted">
                                    At least 5 characters. The owner sees this on their listing.
                                  </p>
                                </div>
                                <SubmitButton
                                  variant="danger"
                                  pendingLabel="Rejecting…"
                                  className="w-full"
                                  disabled={!hasSupabaseAdminEnv}
                                >
                                  <XCircle className="size-3.5" aria-hidden />
                                  Reject listing
                                </SubmitButton>
                              </form>
                            </div>
                          ) : (
                            <div className="shrink-0">
                              <span className="inline-flex items-center gap-1.5 rounded-full border border-foreground/15 bg-background/40 px-3.5 py-2 text-[11px] text-muted">
                                <Clock className="size-3.5" aria-hidden />
                                {listing.status === 'approved'
                                  ? 'Live for students'
                                  : listing.status === 'hidden'
                                    ? 'Hidden by admin action'
                                    : listing.status === 'rejected'
                                      ? 'Waiting for owner fixes'
                                      : 'Owner draft'}
                              </span>
                            </div>
                          )}
                        </div>
                      </Panel>
                    </li>
                  )
                })}
              </ul>

              <Pagination
                page={currentPage}
                totalPages={totalPages}
                makeHref={(target) => makeHref(statusFilter, target)}
                ariaLabel="Admin listings pagination"
              />
            </>
          )}
        </>
      )}
    </div>
  )
}
