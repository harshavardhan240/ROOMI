import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowUpRight,
  ClipboardList,
  Clock,
  Flag,
  LifeBuoy,
  ShieldCheck,
  Users,
} from 'lucide-react'
import {
  REPORT_REASONS,
  SUPPORT_TOPIC_LABELS,
  type ReportReason,
  type SupportTopic,
} from '@roomi/shared'

import { resolveSupportRequestAction } from '@/actions/admin'
import { FeedbackMessage } from '@/components/dashboard/feedback'
import { SubmitButton } from '@/components/dashboard/form-controls'
import { Pagination } from '@/components/dashboard/pagination'
import {
  ActionLink,
  DashboardPageHeader,
  EmptyState,
  Panel,
  Pill,
  SectionError,
  StatCard,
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
import { formatDate, formatRent } from '@/lib/format'
import { hasSupabaseAdminEnv } from '@/lib/env/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const metadata: Metadata = {
  title: 'Admin overview',
  description: 'Moderation queue, reports and owner support requests across Roomi.',
}

interface PendingListingRow {
  id: string
  title: string
  area: string
  monthly_rent: number
  status: string
  updated_at: string
  owner_id: string
}

interface SupportRequestRow {
  id: string
  user_id: string
  listing_id: string | null
  topic: string
  message: string
  status: string
  created_at: string
}

interface SupportListingRef {
  id: string
  title: string
}

interface RequesterProfile {
  id: string
  full_name: string
  business_name: string | null
  phone: string | null
  role: string
}

function reasonLabel(reason: string) {
  return (
    REPORT_REASONS.find((item) => item.value === (reason as ReportReason))?.label ??
    'Other concern'
  )
}

export default async function AdminOverviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase } = await requireRole('admin', '/admin')
  const supportPage = parsePage(firstValue(params.spage))
  const { from, to } = pageRange(supportPage, DASHBOARD_PAGE_SIZE)

  const feedback = readFeedback(params, {
    success: {
      'support-updated': 'Support request updated.',
    },
    error: {
      invalid: 'That support action was not valid. Please try again.',
      config: 'Admin actions are unavailable until the server service role key is configured.',
      'not-found': 'That support request could not be found.',
      update: 'We could not update that support request. Please try again.',
    },
  })

  const [
    pendingCountResult,
    openReportsCountResult,
    openSupportCountResult,
    approvedCountResult,
    pendingListingsResult,
    reportsPreviewResult,
    supportResult,
  ] = await Promise.all([
    supabase
      .from('listings')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
    supabase
      .from('reports')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending'),
    supabase
      .from('support_requests')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'open'),
    supabase
      .from('listings')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'approved'),
    supabase
      .from('listings')
      .select('id, title, area, monthly_rent, status, updated_at, owner_id')
      .eq('status', 'pending')
      .order('updated_at', { ascending: true })
      .limit(5),
    supabase
      .from('reports')
      .select('id, listing_id, reason, description, created_at')
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(4),
    supabase
      .from('support_requests')
      .select('id, user_id, listing_id, topic, message, status, created_at', {
        count: 'exact',
      })
      .order('created_at', { ascending: false })
      .range(from, to),
  ])

  const pendingCount = pendingCountResult.count ?? 0
  const openReports = openReportsCountResult.count ?? 0
  const openSupport = openSupportCountResult.count ?? 0
  const approvedCount = approvedCountResult.count ?? 0

  const pendingListings = (pendingListingsResult.data ?? []) as PendingListingRow[]
  const reportsPreview = (reportsPreviewResult.data ?? []) as Array<{
    id: string
    listing_id: string
    reason: string
    description: string | null
    created_at: string
  }>
  const supportRequests = (supportResult.data ?? []) as SupportRequestRow[]
  const supportTotal = supportResult.count ?? 0
  const supportTotalPages = Math.max(1, Math.ceil(supportTotal / DASHBOARD_PAGE_SIZE))

  const listingIds = Array.from(
    new Set(supportRequests.map((request) => request.listing_id).filter((id): id is string => Boolean(id))),
  )
  const userIds = Array.from(new Set(supportRequests.map((request) => request.user_id)))

  const listingTitles = new Map<string, string>()
  const requesterProfiles = new Map<string, RequesterProfile>()

  if (hasSupabaseAdminEnv) {
    const admin = createAdminClient()
    const [supportListingsResult, profilesResult] = await Promise.all([
      listingIds.length > 0
        ? admin.from('listings').select('id, title').in('id', listingIds)
        : Promise.resolve({ data: [] as SupportListingRef[], error: null }),
      userIds.length > 0
        ? admin
            .from('profiles')
            .select('id, full_name, business_name, phone, role')
            .in('id', userIds)
        : Promise.resolve({ data: [] as RequesterProfile[], error: null }),
    ])
    for (const listing of (supportListingsResult.data ?? []) as SupportListingRef[]) {
      listingTitles.set(listing.id, listing.title)
    }
    for (const profile of (profilesResult.data ?? []) as RequesterProfile[]) {
      requesterProfiles.set(profile.id, profile)
    }
  }

  const previewListingIds = Array.from(
    new Set([...pendingListings.map((listing) => listing.id), ...reportsPreview.map((report) => report.listing_id)]),
  )
  const previewTitles = new Map<string, string>()
  for (const listing of pendingListings) previewTitles.set(listing.id, listing.title)
  if (previewListingIds.length > 0) {
    const missing = previewListingIds.filter((id) => !previewTitles.has(id))
    if (missing.length > 0) {
      const { data } = await supabase.from('listings').select('id, title').in('id', missing)
      for (const row of (data ?? []) as SupportListingRef[]) previewTitles.set(row.id, row.title)
    }
  }

  const queryFailed =
    Boolean(pendingCountResult.error) ||
    Boolean(openReportsCountResult.error) ||
    Boolean(openSupportCountResult.error) ||
    Boolean(approvedCountResult.error) ||
    Boolean(pendingListingsResult.error) ||
    Boolean(reportsPreviewResult.error) ||
    Boolean(supportResult.error)

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="Admin console"
        title={
          <>
            Keep Roomi <em className="italic text-accent">trustworthy.</em>
          </>
        }
        description="Review listings waiting for approval, work through student reports and help owners with verification and support requests. Every admin action is logged."
        actions={
          <>
            <ActionLink href="/admin/listings?status=pending">
              <ShieldCheck className="size-4" aria-hidden />
              Moderation queue
            </ActionLink>
            <ActionLink href="/admin/reports" variant="secondary">
              <Flag className="size-4" aria-hidden />
              Reports
            </ActionLink>
          </>
        }
      />

      <FeedbackMessage feedback={feedback} />

      {!hasSupabaseAdminEnv ? (
        <FormMessage tone="info">
          Owner contact details and moderation actions need the server service role key configured
          on this deployment. You can still read the queues below.
        </FormMessage>
      ) : null}

      {queryFailed ? (
        <SectionError>
          Some admin queues could not be loaded right now. Refresh the page to try again.
        </SectionError>
      ) : null}

      <section aria-label="Moderation overview" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Pending approval"
          value={pendingCount}
          hint={pendingCount > 0 ? 'Listings waiting for a Roomi decision' : 'No listings waiting'}
          icon={<Clock className="size-4" aria-hidden />}
          tone="warning"
        />
        <StatCard
          label="Open reports"
          value={openReports}
          hint={openReports > 0 ? 'Student and owner reports to review' : 'No open reports'}
          icon={<Flag className="size-4" aria-hidden />}
          tone="danger"
        />
        <StatCard
          label="Open support requests"
          value={openSupport}
          hint={openSupport > 0 ? 'Owners waiting for Roomi help' : 'No open requests'}
          icon={<LifeBuoy className="size-4" aria-hidden />}
          tone="accent"
        />
        <StatCard
          label="Live listings"
          value={approvedCount}
          hint="Approved and visible to students"
          icon={<ClipboardList className="size-4" aria-hidden />}
          tone="success"
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
        <Panel>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
                Listing moderation
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-medium leading-tight tracking-[-0.025em]">
                Waiting for review
              </h2>
            </div>
            <Link
              href="/admin/listings?status=pending"
              className="text-xs font-semibold text-muted underline underline-offset-4 hover:text-foreground"
            >
              Open queue
            </Link>
          </div>

          {pendingListings.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-foreground/20 bg-background/35 px-4 py-5 text-sm leading-6 text-muted">
              Nothing is waiting for approval right now. New and edited listings will appear here.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {pendingListings.map((listing) => (
                <li key={listing.id}>
                  <Link
                    href="/admin/listings?status=pending"
                    className="flex items-start justify-between gap-3 rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3 transition-colors hover:border-accent/40"
                  >
                    <span className="min-w-0">
                      <span className="block break-words text-sm font-medium text-foreground/95">
                        {listing.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted">
                        {listing.area} · {formatRent(listing.monthly_rent)} / month · updated{' '}
                        {formatDate(listing.updated_at)}
                      </span>
                    </span>
                    <ArrowUpRight className="mt-1 size-4 shrink-0 text-muted" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel>
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
                Reports queue
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-medium leading-tight tracking-[-0.025em]">
                Newest open reports
              </h2>
            </div>
            <Link
              href="/admin/reports"
              className="text-xs font-semibold text-muted underline underline-offset-4 hover:text-foreground"
            >
              All reports
            </Link>
          </div>

          {reportsPreview.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-foreground/20 bg-background/35 px-4 py-5 text-sm leading-6 text-muted">
              No open reports. Student and owner reports about listings or reviews will show up
              here.
            </p>
          ) : (
            <ul className="mt-4 space-y-2.5">
              {reportsPreview.map((report) => (
                <li
                  key={report.id}
                  className="rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Pill tone="warning">Pending review</Pill>
                    <span className="text-[11px] text-muted">
                      {formatDate(report.created_at)}
                    </span>
                  </div>
                  <p className="mt-2 break-words text-sm font-medium text-foreground/95">
                    {previewTitles.get(report.listing_id) ?? 'Listing'}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">{reasonLabel(report.reason)}</p>
                  {report.description ? (
                    <p className="mt-1.5 line-clamp-2 text-xs leading-6 text-muted">
                      {report.description}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel>
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
              Owner support
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-medium leading-tight tracking-[-0.025em]">
              Support requests
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-muted">
              Resolving a verification request marks that owner as verified. Payment requests
              should only be resolved after checking Razorpay.
            </p>
          </div>
          {supportTotal > 0 ? (
            <span className="text-xs text-muted">
              {supportTotal} request{supportTotal === 1 ? '' : 's'}
            </span>
          ) : null}
        </div>

        {supportResult.error ? (
          <div className="mt-4">
            <SectionError>
              Support requests could not be loaded right now. Refresh the page to try again.
            </SectionError>
          </div>
        ) : supportTotal === 0 ? (
          <div className="mt-4">
            <EmptyState
              icon={<LifeBuoy className="size-5" aria-hidden />}
              title="No support requests yet"
              description="Messages owners send from their profile about listings, verification or payments will appear here."
            />
          </div>
        ) : (
          <>
            <ul className="mt-5 space-y-4">
              {supportRequests.map((request) => {
                const profile = requesterProfiles.get(request.user_id)
                const listingTitle = request.listing_id
                  ? listingTitles.get(request.listing_id)
                  : null
                const topicLabel =
                  SUPPORT_TOPIC_LABELS[request.topic as SupportTopic] ?? 'Support request'
                const resolved = request.status === 'resolved'
                return (
                  <li key={request.id}>
                    <article className="rounded-2xl border border-foreground/10 bg-background/40 p-4 sm:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Pill tone={resolved ? 'success' : 'warning'}>
                              {resolved ? 'Resolved' : 'Open'}
                            </Pill>
                            <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                              {topicLabel}
                            </span>
                          </div>
                          <p className="mt-2.5 inline-flex items-center gap-2 text-sm font-medium text-foreground/95">
                            <Users className="size-3.5 text-accent" aria-hidden />
                            {profile
                              ? `${profile.full_name || 'Owner'}${profile.business_name ? ` · ${profile.business_name}` : ''}`
                              : hasSupabaseAdminEnv
                                ? 'Owner account'
                                : 'Owner contact hidden (service role not configured)'}
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            {profile?.phone ? `${profile.phone} · ` : ''}Sent{' '}
                            {formatDate(request.created_at)}
                            {listingTitle ? ` · About “${listingTitle}”` : ''}
                          </p>
                        </div>

                        <form action={resolveSupportRequestAction} className="flex flex-wrap gap-2">
                          <input type="hidden" name="requestId" value={request.id} />
                          {resolved ? (
                            <SubmitButton
                              name="resolution"
                              value="open"
                              variant="ghost"
                              pendingLabel="Reopening…"
                              className="min-h-10 px-4 py-2 text-[11px]"
                            >
                              Reopen
                            </SubmitButton>
                          ) : (
                            <SubmitButton
                              name="resolution"
                              value="resolved"
                              variant="secondary"
                              pendingLabel="Resolving…"
                              className="min-h-10 px-4 py-2 text-[11px]"
                            >
                              Mark resolved
                            </SubmitButton>
                          )}
                        </form>
                      </div>
                      <p className="mt-3 whitespace-pre-line break-words rounded-xl bg-surface/70 px-4 py-3 text-sm leading-6 text-foreground/85">
                        {request.message}
                      </p>
                    </article>
                  </li>
                )
              })}
            </ul>

            <Pagination
              page={Math.min(supportPage, supportTotalPages)}
              totalPages={supportTotalPages}
              makeHref={(target) =>
                target > 1 ? `/admin?spage=${target}` : '/admin'
              }
              ariaLabel="Support requests pagination"
            />
          </>
        )}
      </Panel>
    </div>
  )
}
