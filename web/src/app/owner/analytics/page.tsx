import type { Metadata } from 'next'
import Link from 'next/link'
import {
  BarChart3,
  Bookmark,
  Eye,
  Lightbulb,
  MessageSquare,
  MousePointerClick,
  TrendingUp,
} from 'lucide-react'
import type { ListingStatus } from '@roomi/shared'

import { Pagination } from '@/components/dashboard/pagination'
import {
  DashboardPageHeader,
  EmptyState,
  Panel,
  Pill,
  SectionError,
  StatCard,
  type Tone,
} from '@/components/dashboard/ui'
import { requireRole } from '@/lib/auth/session'
import { DASHBOARD_PAGE_SIZE, firstValue, parsePage } from '@/lib/dashboard'

export const metadata: Metadata = {
  title: 'Analytics',
  description:
    'See how students find and act on your rooms over the last 7 or 30 days, per listing.',
}

const STATUS_META: Record<ListingStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  pending: { label: 'In review', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  hidden: { label: 'Hidden', tone: 'neutral' },
}

interface AnalyticsRow {
  listing_id: string
  title: string
  status: ListingStatus
  views: number | string
  saves: number | string
  contact_clicks: number | string
  enquiries: number | string
  total_count: number | string
}

const TIPS: ReadonlyArray<{ title: string; body: string }> = [
  {
    title: 'Views high, contacts low?',
    body: 'Check that rent, deposit and house rules match the room. Surprises in the details put students off before they call.',
  },
  {
    title: 'Add real photos',
    body: 'Rooms with clear photos of the bedroom, bathroom and entrance get more saves than listings without any.',
  },
  {
    title: 'Keep vacancy accurate',
    body: 'Update vacant beds after every visit and move-in so students only enquire about rooms that are actually free.',
  },
  {
    title: 'Reply quickly',
    body: 'Students usually message a few owners. Mark enquiries as contacted as soon as you reply to stand out.',
  },
  {
    title: 'Featured placement helps',
    body: 'Featured listings show up first in Scout results. Only pay through Roomi checkout — never send money to individuals.',
  },
]

function toCount(value: number | string | null | undefined) {
  const numeric = Number(value ?? 0)
  return Number.isFinite(numeric) ? numeric : 0
}

export default async function OwnerAnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase } = await requireRole('owner', '/owner/analytics')

  const days = firstValue(params.days) === '30' ? 30 : 7
  const requestedPage = parsePage(firstValue(params.page))
  const offset = (requestedPage - 1) * DASHBOARD_PAGE_SIZE

  const { data, error } = await supabase.rpc('owner_listing_analytics', {
    p_days: days,
    p_limit: DASHBOARD_PAGE_SIZE,
    p_offset: offset,
  })

  const rows = ((data ?? []) as unknown as AnalyticsRow[]).map((row) => ({
    ...row,
    views: toCount(row.views),
    saves: toCount(row.saves),
    contact_clicks: toCount(row.contact_clicks),
    enquiries: toCount(row.enquiries),
    total_count: toCount(row.total_count),
  }))

  const total = rows[0]?.total_count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / DASHBOARD_PAGE_SIZE))
  const currentPage = Math.min(requestedPage, totalPages)

  const totalViews = rows.reduce((sum, row) => sum + row.views, 0)
  const totalSaves = rows.reduce((sum, row) => sum + row.saves, 0)
  const totalClicks = rows.reduce((sum, row) => sum + row.contact_clicks, 0)
  const totalEnquiries = rows.reduce((sum, row) => sum + row.enquiries, 0)
  const maxViews = Math.max(1, ...rows.map((row) => row.views))

  const rangeLabel = days === 30 ? 'Last 30 days' : 'Last 7 days'

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="Analytics"
        title={
          <>
            What is working, <em className="italic text-accent">room by room.</em>
          </>
        }
        description="Counts of views, saves, contact taps and enquiries for each of your listings. Numbers update as students act on your rooms."
        actions={
          <nav aria-label="Analytics date range" className="flex flex-wrap gap-2">
            {(
              [
                { value: 7, label: 'Last 7 days' },
                { value: 30, label: 'Last 30 days' },
              ] as const
            ).map((option) => {
              const active = days === option.value
              return (
                <Link
                  key={option.value}
                  href={
                    option.value === 30
                      ? '/owner/analytics?days=30'
                      : '/owner/analytics'
                  }
                  aria-current={active ? 'page' : undefined}
                  className={`inline-flex min-h-11 items-center rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-accent/60 bg-accent/15 text-accent-strong'
                      : 'border-foreground/15 bg-background/40 text-muted hover:border-foreground/30 hover:text-foreground'
                  }`}
                >
                  {option.label}
                </Link>
              )
            })}
          </nav>
        }
      />

      {error ? (
        <SectionError>
          We could not load your analytics right now. Refresh the page to try again.
        </SectionError>
      ) : total === 0 ? (
        <EmptyState
          icon={<BarChart3 className="size-5" aria-hidden />}
          title="No listings to measure yet"
          description="Add a listing and submit it for review. Once it is live, this page shows how students view, save and contact you about each room."
          action={
            <Link
              href="/owner/listings/new"
              className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 py-2.5 text-xs font-semibold text-accent-foreground transition-colors hover:bg-dawn"
            >
              Add a listing
            </Link>
          }
        />
      ) : (
        <>
          <section aria-label={`${rangeLabel} totals`} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Views"
              value={totalViews}
              hint={`Listing page opens · ${rangeLabel.toLowerCase()}`}
              icon={<Eye className="size-4" aria-hidden />}
            />
            <StatCard
              label="Saves"
              value={totalSaves}
              hint="Students keeping a room for later"
              icon={<Bookmark className="size-4" aria-hidden />}
              tone="success"
            />
            <StatCard
              label="Contact clicks"
              value={totalClicks}
              hint="Calls, WhatsApp taps and message starts"
              icon={<MousePointerClick className="size-4" aria-hidden />}
              tone="warning"
            />
            <StatCard
              label="Enquiries"
              value={totalEnquiries}
              hint="Unique students who reached out"
              icon={<MessageSquare className="size-4" aria-hidden />}
              tone="accent"
            />
          </section>

          <p className="text-xs leading-6 text-muted">
            Totals cover the {rows.length} listing{rows.length === 1 ? '' : 's'} shown on this page
            for {rangeLabel.toLowerCase()}.
          </p>

          <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,0.6fr)] xl:items-start">
            <Panel>
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
                  <TrendingUp className="size-5" aria-hidden />
                </span>
                <div>
                  <h2 className="font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                    Per listing
                  </h2>
                  <p className="mt-1.5 text-sm leading-6 text-muted">
                    {rangeLabel} · {total} listing{total === 1 ? '' : 's'} in total
                  </p>
                </div>
              </div>

              <ul className="mt-6 space-y-4">
                {rows.map((row) => {
                  const meta = STATUS_META[row.status] ?? STATUS_META.draft
                  const barWidth = Math.max(4, Math.round((row.views / maxViews) * 100))
                  return (
                    <li
                      key={row.listing_id}
                      className="rounded-2xl border border-foreground/10 bg-background/40 p-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <h3 className="min-w-0 break-words font-display text-lg font-medium leading-snug tracking-[-0.01em]">
                          <Link
                            href={`/owner/listings/${row.listing_id}`}
                            className="hover:text-accent-strong"
                          >
                            {row.title}
                          </Link>
                        </h3>
                        <Pill tone={meta.tone}>{meta.label}</Pill>
                      </div>

                      <div
                        className="mt-3 h-2 overflow-hidden rounded-full bg-foreground/10"
                        role="img"
                        aria-label={`${row.views} view${row.views === 1 ? '' : 's'} in the ${rangeLabel.toLowerCase()}`}
                      >
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>

                      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                        <div>
                          <dt className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                            Views
                          </dt>
                          <dd className="mt-1 font-display text-2xl font-medium leading-none tracking-[-0.02em]">
                            {row.views}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                            Saves
                          </dt>
                          <dd className="mt-1 font-display text-2xl font-medium leading-none tracking-[-0.02em]">
                            {row.saves}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                            Contact taps
                          </dt>
                          <dd className="mt-1 font-display text-2xl font-medium leading-none tracking-[-0.02em]">
                            {row.contact_clicks}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                            Enquiries
                          </dt>
                          <dd className="mt-1 font-display text-2xl font-medium leading-none tracking-[-0.02em]">
                            {row.enquiries}
                          </dd>
                        </div>
                      </dl>
                    </li>
                  )
                })}
              </ul>

              <Pagination
                page={currentPage}
                totalPages={totalPages}
                makeHref={(target) => {
                  const query = new URLSearchParams()
                  if (days === 30) query.set('days', '30')
                  if (target > 1) query.set('page', String(target))
                  const search = query.toString()
                  return search ? `/owner/analytics?${search}` : '/owner/analytics'
                }}
                ariaLabel="Analytics pagination"
              />
            </Panel>

            <Panel>
              <div className="flex items-start gap-3">
                <span className="grid size-11 shrink-0 place-items-center rounded-full border border-warning/35 bg-warning/10 text-warning">
                  <Lightbulb className="size-5" aria-hidden />
                </span>
                <div>
                  <h2 className="font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                    Plain tips
                  </h2>
                  <p className="mt-1.5 text-sm leading-6 text-muted">
                    Simple things that help a listing turn views into visits.
                  </p>
                </div>
              </div>

              <ul className="mt-5 space-y-3">
                {TIPS.map((tip) => (
                  <li
                    key={tip.title}
                    className="rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3"
                  >
                    <p className="text-sm font-medium text-foreground/95">{tip.title}</p>
                    <p className="mt-1 text-xs leading-6 text-muted">{tip.body}</p>
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        </>
      )}

      <p className="text-xs leading-6 text-muted">
        Analytics only include activity on listings that belong to your owner account. Student
        identities are never shown.
      </p>
    </div>
  )
}
