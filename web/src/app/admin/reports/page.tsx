import type { Metadata } from 'next'
import Link from 'next/link'
import { CheckCircle2, EyeOff, Flag, ShieldAlert, XCircle } from 'lucide-react'
import {
  REPORT_REASONS,
  type ReportReason,
  type ReportStatus,
} from '@roomi/shared'

import { resolveReportAction } from '@/actions/admin'
import { FeedbackMessage } from '@/components/dashboard/feedback'
import { SubmitButton } from '@/components/dashboard/form-controls'
import { Pagination } from '@/components/dashboard/pagination'
import { Stars } from '@/components/dashboard/stars'
import {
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
import { formatDate } from '@/lib/format'
import { hasSupabaseAdminEnv } from '@/lib/env/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const metadata: Metadata = {
  title: 'Admin reports',
  description: 'Review reports about listings and reviews, then dismiss, mark reviewed or act.',
}

const REPORT_STATUSES = ['pending', 'reviewed', 'dismissed', 'actioned'] as const

const STATUS_META: Record<ReportStatus, { label: string; tone: Tone }> = {
  pending: { label: 'Pending review', tone: 'warning' },
  reviewed: { label: 'Reviewed', tone: 'neutral' },
  dismissed: { label: 'Dismissed', tone: 'neutral' },
  actioned: { label: 'Actioned', tone: 'success' },
}

interface ReportRow {
  id: string
  listing_id: string
  review_id: string | null
  reported_by: string
  reason: string
  description: string | null
  status: ReportStatus
  created_at: string
}

interface ListingRef {
  id: string
  title: string
  area: string
  owner_id: string
  status: string
}

interface ReviewRef {
  id: string
  rating: number
  comment: string | null
  reviewer_id: string
}

interface ReporterProfile {
  id: string
  full_name: string
  phone: string | null
  role: string
}

function isReportStatus(value: string | undefined): value is ReportStatus {
  return Boolean(value && (REPORT_STATUSES as readonly string[]).includes(value))
}

function reasonLabel(reason: string) {
  return (
    REPORT_REASONS.find((item) => item.value === (reason as ReportReason))?.label ??
    'Other concern'
  )
}

export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase } = await requireRole('admin', '/admin/reports')

  const rawStatus = firstValue(params.status)
  const statusFilter: ReportStatus | null = isReportStatus(rawStatus) ? rawStatus : null
  const page = parsePage(firstValue(params.page))
  const { from, to } = pageRange(page, DASHBOARD_PAGE_SIZE)

  const feedback = readFeedback(params, {
    success: {
      'report-updated': 'Report updated.',
    },
    error: {
      invalid: 'That report action was not valid.',
      config: 'Admin actions are unavailable until the server service role key is configured.',
      update: 'We could not update that report. Please try again.',
    },
  })

  let query = supabase
    .from('reports')
    .select('id, listing_id, review_id, reported_by, reason, description, status, created_at', {
      count: 'exact',
    })
  if (statusFilter) query = query.eq('status', statusFilter)

  const [reportsResult, countsResult] = await Promise.all([
    query.order('created_at', { ascending: false }).range(from, to),
    supabase.from('reports').select('status').limit(2000),
  ])

  const reports = (reportsResult.data ?? []) as ReportRow[]
  const total = reportsResult.count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / DASHBOARD_PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)

  const counts = new Map<string, number>()
  for (const row of (countsResult.data ?? []) as Array<{ status: string }>) {
    counts.set(row.status, (counts.get(row.status) ?? 0) + 1)
  }
  const allCount = Array.from(counts.values()).reduce((sum, value) => sum + value, 0)

  const listingsMap = new Map<string, ListingRef>()
  const reviewsMap = new Map<string, ReviewRef>()
  const reportersMap = new Map<string, ReporterProfile>()

  const listingIds = Array.from(new Set(reports.map((report) => report.listing_id)))
  const reviewIds = Array.from(
    new Set(reports.map((report) => report.review_id).filter((id): id is string => Boolean(id))),
  )

  if (listingIds.length > 0) {
    const { data } = await supabase
      .from('listings')
      .select('id, title, area, owner_id, status')
      .in('id', listingIds)
    for (const listing of (data ?? []) as ListingRef[]) listingsMap.set(listing.id, listing)
  }

  if (reviewIds.length > 0) {
    const { data } = await supabase
      .from('reviews')
      .select('id, rating, comment, reviewer_id')
      .in('id', reviewIds)
    for (const review of (data ?? []) as ReviewRef[]) reviewsMap.set(review.id, review)
  }

  if (hasSupabaseAdminEnv) {
    const reporterIds = Array.from(new Set(reports.map((report) => report.reported_by)))
    if (reporterIds.length > 0) {
      const admin = createAdminClient()
      const { data } = await admin
        .from('profiles')
        .select('id, full_name, phone, role')
        .in('id', reporterIds)
      for (const profile of (data ?? []) as ReporterProfile[]) reportersMap.set(profile.id, profile)
    }
  }

  const makeHref = (targetStatus: ReportStatus | null, targetPage = 1) => {
    const next = new URLSearchParams()
    if (targetStatus) next.set('status', targetStatus)
    if (targetPage > 1) next.set('page', String(targetPage))
    const queryString = next.toString()
    return queryString ? `/admin/reports?${queryString}` : '/admin/reports'
  }

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="Admin · Reports"
        title={
          <>
            Student reports, <em className="italic text-accent">handled.</em>
          </>
        }
        description="Read what students and owners flagged. Mark reports reviewed, dismiss ones that do not break the rules, or take action to hide a listing that does."
        actions={
          <Link
            href="/admin"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/25 px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
          >
            Back to admin overview
          </Link>
        }
      />

      <FeedbackMessage feedback={feedback} />

      {!hasSupabaseAdminEnv ? (
        <FormMessage tone="info">
          Reporter contact details and report actions need the server service role key configured
          on this deployment.
        </FormMessage>
      ) : null}

      <FormMessage tone="info">
        Taking action on a report hides the listing from students and logs the decision. Hiding is
        reversed only by restoring the listing manually in the database.
      </FormMessage>

      {reportsResult.error ? (
        <SectionError>
          We could not load reports right now. Refresh the page to try again.
        </SectionError>
      ) : (
        <>
          <nav aria-label="Filter reports by status" className="flex flex-wrap gap-2">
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
            {REPORT_STATUSES.map((status) => {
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
                  <Flag className="size-5" aria-hidden />
                )
              }
              title={
                statusFilter === 'pending'
                  ? 'No reports waiting'
                  : statusFilter
                    ? `No ${STATUS_META[statusFilter].label.toLowerCase()} reports`
                    : 'No reports yet'
              }
              description={
                statusFilter === 'pending'
                  ? 'When a student or owner reports a listing or review, it lands here for a decision.'
                  : 'Try another status filter to see reports in a different state.'
              }
              action={
                statusFilter ? (
                  <Link
                    href="/admin/reports"
                    className="inline-flex min-h-11 items-center rounded-full border border-foreground/25 px-5 py-2.5 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
                  >
                    Show all reports
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <>
              <ul className="space-y-4">
                {reports.map((report) => {
                  const meta = STATUS_META[report.status] ?? STATUS_META.pending
                  const listing = listingsMap.get(report.listing_id)
                  const review = report.review_id ? reviewsMap.get(report.review_id) : undefined
                  const reporter = reportersMap.get(report.reported_by)
                  return (
                    <li key={report.id}>
                      <Panel as="article">
                        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Pill tone={meta.tone}>{meta.label}</Pill>
                              <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                                {reasonLabel(report.reason)}
                              </span>
                              {report.review_id ? (
                                <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-accent">
                                  Review report
                                </span>
                              ) : null}
                            </div>

                            <h2 className="mt-3 break-words font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                              {listing ? (
                                <Link
                                  href={`/listings/${listing.id}`}
                                  className="hover:text-accent-strong"
                                >
                                  {listing.title}
                                </Link>
                              ) : (
                                'Listing no longer available'
                              )}
                            </h2>
                            {listing ? (
                              <p className="mt-1 text-xs text-muted">
                                {listing.area} · Listing status: {listing.status}
                              </p>
                            ) : null}

                            {report.description ? (
                              <p className="mt-3 whitespace-pre-line break-words rounded-2xl bg-background/40 px-4 py-3 text-sm leading-6 text-foreground/85">
                                {report.description}
                              </p>
                            ) : (
                              <p className="mt-3 text-xs italic text-muted">
                                No extra details were added to this report.
                              </p>
                            )}

                            {review ? (
                              <div className="mt-3 rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3">
                                <div className="flex flex-wrap items-center gap-2">
                                  <Stars
                                    rating={review.rating}
                                    label={`${review.rating} out of 5 stars`}
                                  />
                                  <span className="text-[11px] text-muted">Reported review</span>
                                </div>
                                {review.comment ? (
                                  <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-foreground/85">
                                    {review.comment}
                                  </p>
                                ) : (
                                  <p className="mt-2 text-xs italic text-muted">
                                    Rating only, no written comment.
                                  </p>
                                )}
                              </div>
                            ) : null}

                            <p className="mt-3 text-xs leading-6 text-muted">
                              Reported {formatDate(report.created_at)}
                              {' · '}
                              {reporter
                                ? `${reporter.full_name || 'Member'} (${reporter.role})${reporter.phone ? ` · ${reporter.phone}` : ''}`
                                : hasSupabaseAdminEnv
                                  ? 'Reporter profile not found'
                                  : 'Reporter details hidden (service role not configured)'}
                            </p>
                          </div>

                          <form
                            action={resolveReportAction}
                            className="w-full shrink-0 space-y-2.5 rounded-2xl border border-foreground/10 bg-background/40 p-4 lg:w-64"
                          >
                            <input type="hidden" name="reportId" value={report.id} />
                            <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted">
                              Decision
                            </p>
                            {report.status !== 'reviewed' ? (
                              <SubmitButton
                                name="status"
                                value="reviewed"
                                variant="secondary"
                                pendingLabel="Saving…"
                                className="w-full"
                                disabled={!hasSupabaseAdminEnv}
                              >
                                Mark reviewed
                              </SubmitButton>
                            ) : null}
                            {report.status !== 'dismissed' ? (
                              <SubmitButton
                                name="status"
                                value="dismissed"
                                variant="ghost"
                                pendingLabel="Saving…"
                                className="w-full"
                                disabled={!hasSupabaseAdminEnv}
                              >
                                <XCircle className="size-3.5" aria-hidden />
                                Dismiss report
                              </SubmitButton>
                            ) : null}
                            {report.status !== 'actioned' ? (
                              <SubmitButton
                                name="status"
                                value="actioned"
                                variant="danger"
                                pendingLabel="Hiding listing…"
                                className="w-full"
                                disabled={!hasSupabaseAdminEnv}
                              >
                                <EyeOff className="size-3.5" aria-hidden />
                                Take action · hide listing
                              </SubmitButton>
                            ) : null}
                          </form>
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
                ariaLabel="Reports pagination"
              />

              <p className="inline-flex items-start gap-2 text-xs leading-6 text-muted">
                <ShieldAlert className="mt-1 size-3.5 shrink-0 text-warning" aria-hidden />
                Reports about reviews are checked against the review content above. Dismiss reports
                that are mistaken or retaliatory.
              </p>
            </>
          )}
        </>
      )}
    </div>
  )
}
