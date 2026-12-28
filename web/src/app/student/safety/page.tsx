import type { Metadata } from 'next'
import Link from 'next/link'
import { CheckCircle2, Flag, ShieldCheck } from 'lucide-react'
import { REPORT_REASONS, type ReportReason, type ReportStatus } from '@roomi/shared'

import { FeedbackMessage } from '@/components/dashboard/feedback'
import { Pagination } from '@/components/dashboard/pagination'
import { SafetyReportForm } from '@/components/dashboard/task-forms'
import {
  DashboardPageHeader,
  EmptyState,
  Panel,
  Pill,
  SectionError,
  type Tone,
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
import { SAFETY_TIPS } from '@/lib/safety-tips'

export const metadata: Metadata = {
  title: 'Safety',
  description: 'Report a listing that looks wrong and read practical room-hunting safety tips.',
}

const REPORT_STATUS_META: Record<ReportStatus, { label: string; tone: Tone }> = {
  pending: { label: 'In review', tone: 'warning' },
  reviewed: { label: 'Reviewed', tone: 'neutral' },
  dismissed: { label: 'Dismissed', tone: 'neutral' },
  actioned: { label: 'Action taken', tone: 'success' },
}

function reasonLabel(reason: string) {
  return (
    REPORT_REASONS.find((item) => item.value === (reason as ReportReason))?.label ?? 'Other concern'
  )
}

interface ListingOption {
  id: string
  title: string
}

interface ReportRow {
  id: string
  listing_id: string
  reason: string
  description: string | null
  status: ReportStatus
  created_at: string
  listings: { id: string; title: string } | Array<{ id: string; title: string }> | null
}

export default async function StudentSafetyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase, user } = await requireRole('student', '/student/safety')
  const reportPage = parsePage(firstValue(params.rpage))
  const { from, to } = pageRange(reportPage, DASHBOARD_PAGE_SIZE)

  const feedback = readFeedback(params, {
    success: {
      reported: 'Report sent. Roomi reviews every report before taking action.',
    },
    error: {
      reported: 'We could not send that report. Please try again.',
    },
  })

  const [savedResult, enquiryResult, viewResult, liveResult, reportsResult] = await Promise.all([
    supabase.from('saved_listings').select('listing_id').eq('user_id', user.id).limit(60),
    supabase.from('enquiries').select('listing_id').eq('student_id', user.id).limit(60),
    supabase
      .from('listing_events')
      .select('listing_id')
      .eq('user_id', user.id)
      .limit(60),
    supabase
      .from('listings')
      .select('id, title')
      .eq('status', 'approved')
      .order('created_at', { ascending: false })
      .limit(60),
    supabase
      .from('reports')
      .select('id, listing_id, reason, description, status, created_at, listings(id, title)', {
        count: 'exact',
      })
      .eq('reported_by', user.id)
      .order('created_at', { ascending: false })
      .range(from, to),
  ])

  const optionMap = new Map<string, ListingOption>()
  for (const row of (liveResult.data ?? []) as ListingOption[]) {
    if (row?.id) optionMap.set(row.id, row)
  }

  const relatedIds = Array.from(
    new Set([
      ...((savedResult.data ?? []) as Array<{ listing_id: string }>).map((row) => row.listing_id),
      ...((enquiryResult.data ?? []) as Array<{ listing_id: string }>).map((row) => row.listing_id),
      ...((viewResult.data ?? []) as Array<{ listing_id: string }>).map((row) => row.listing_id),
    ]),
  ).filter((id) => id && !optionMap.has(id))

  if (relatedIds.length > 0) {
    const { data: relatedData } = await supabase
      .from('listings')
      .select('id, title')
      .in('id', relatedIds)
    for (const row of (relatedData ?? []) as ListingOption[]) {
      if (row?.id) optionMap.set(row.id, row)
    }
  }

  const listings = Array.from(optionMap.values())
  const requestedListing = firstValue(params.listing)
  const defaultListingId =
    requestedListing && optionMap.has(requestedListing) ? requestedListing : undefined

  const reports = (reportsResult.data ?? []) as unknown as ReportRow[]
  const reportTotal = reportsResult.count ?? 0
  const reportTotalPages = Math.max(1, Math.ceil(reportTotal / DASHBOARD_PAGE_SIZE))

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="Safety"
        title={
          <>
            Room hunting, <em className="italic text-accent">with your eyes open.</em>
          </>
        }
        description="If a listing looks fake, mispriced or unsafe, tell Roomi. Reports are private and reviewed by the Roomi team."
        actions={
          <Link
            href="/student"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/25 px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
          >
            Back to home
          </Link>
        }
      />

      <FeedbackMessage feedback={feedback} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:items-start">
        <Panel>
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
              <Flag className="size-5" aria-hidden />
            </span>
            <div>
              <h2 className="font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                Report a listing
              </h2>
              <p className="mt-1.5 text-sm leading-6 text-muted">
                Pick a room, choose what is wrong and add any detail that helps us check it. You
                can report each listing once.
              </p>
            </div>
          </div>

          <div className="mt-5">
            {listings.length > 0 ? (
              <SafetyReportForm listings={listings} defaultListingId={defaultListingId} />
            ) : (
              <EmptyState
                icon={<Flag className="size-5" aria-hidden />}
                title="No live listings to report yet"
                description="As soon as approved rooms are live around your campus, you can report a problem with any of them here."
                action={
                  <Link
                    href="/listings"
                    className="inline-flex min-h-11 items-center rounded-full border border-foreground/25 px-5 py-2.5 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
                  >
                    Browse rooms
                  </Link>
                }
              />
            )}
          </div>

          <section aria-labelledby="your-reports-heading" className="mt-8 border-t border-foreground/10 pt-6">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h3
                id="your-reports-heading"
                className="font-display text-xl font-medium leading-tight tracking-[-0.02em]"
              >
                Your reports
              </h3>
              {reportTotal > 0 ? (
                <span className="text-xs text-muted">
                  {reportTotal} report{reportTotal === 1 ? '' : 's'}
                </span>
              ) : null}
            </div>

            {reportsResult.error ? (
              <div className="mt-4">
                <SectionError>
                  Your reports could not be loaded right now. Refresh the page to try again.
                </SectionError>
              </div>
            ) : reportTotal === 0 ? (
              <p className="mt-3 text-sm leading-6 text-muted">
                You have not reported any listing. If something looks off, use the form above and
                we will look into it.
              </p>
            ) : (
              <>
                <ul className="mt-4 space-y-2.5">
                  {reports.map((report) => {
                    const listing = Array.isArray(report.listings)
                      ? report.listings[0]
                      : report.listings
                    const meta =
                      REPORT_STATUS_META[report.status] ?? REPORT_STATUS_META.pending
                    return (
                      <li
                        key={report.id}
                        className="rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="break-words text-sm font-medium text-foreground/95">
                              {listing ? (
                                <Link
                                  href={`/listings/${listing.id}`}
                                  className="hover:text-accent-strong"
                                >
                                  {listing.title}
                                </Link>
                              ) : (
                                'Listing no longer public'
                              )}
                            </p>
                            <p className="mt-1 text-xs text-muted">
                              {reasonLabel(report.reason)} · Submitted {formatDate(report.created_at)}
                            </p>
                          </div>
                          <Pill tone={meta.tone}>{meta.label}</Pill>
                        </div>
                        {report.description ? (
                          <p className="mt-2 text-xs leading-6 text-muted">{report.description}</p>
                        ) : null}
                      </li>
                    )
                  })}
                </ul>
                <Pagination
                  page={Math.min(reportPage, reportTotalPages)}
                  totalPages={reportTotalPages}
                  makeHref={(target) =>
                    target > 1 ? `/student/safety?rpage=${target}` : '/student/safety'
                  }
                  ariaLabel="Your reports pagination"
                />
              </>
            )}
          </section>
        </Panel>

        <Panel>
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-full border border-success/35 bg-success/10 text-success">
              <ShieldCheck className="size-5" aria-hidden />
            </span>
            <div>
              <h2 className="font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                Safety tips before you pay
              </h2>
              <p className="mt-1.5 text-sm leading-6 text-muted">
                A few habits that protect you while you shortlist and visit rooms.
              </p>
            </div>
          </div>
          <ul className="mt-5 space-y-3">
            {SAFETY_TIPS.map((tip) => (
              <li
                key={tip}
                className="flex items-start gap-3 rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3 text-sm leading-6 text-foreground/85"
              >
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                {tip}
              </li>
            ))}
          </ul>
          <p className="mt-5 text-xs leading-6 text-muted">
            In an emergency, call local emergency services first. For anything about a Roomi
            listing, send a report and the team will follow up.
          </p>
        </Panel>
      </div>
    </div>
  )
}
