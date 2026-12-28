import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowUpRight,
  CalendarClock,
  MessageSquare,
  Phone,
  Search,
  XCircle,
} from 'lucide-react'
import {
  ENQUIRY_SOURCE_LABELS,
  ENQUIRY_STATUS_META,
  type EnquirySource,
  type EnquiryStatus,
} from '@roomi/shared'

import { markEnquiryNotInterestedAction } from '@/actions/student'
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
  title: 'My enquiries',
  description: 'Track every room you contacted and update where you are in the conversation.',
}

interface EnquiryListing {
  id: string
  title: string
  area: string
}

interface EnquiryRow {
  id: string
  listing_id: string
  source: EnquirySource
  status: EnquiryStatus
  created_at: string
  updated_at: string
  listings: EnquiryListing | EnquiryListing[] | null
}

const SOURCE_ICON: Record<EnquirySource, typeof Phone> = {
  call: Phone,
  whatsapp: MessageSquare,
  message: MessageSquare,
}

export default async function StudentEnquiriesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase, user } = await requireRole('student', '/student/enquiries')
  const page = parsePage(firstValue(params.page))
  const { from, to } = pageRange(page, DASHBOARD_PAGE_SIZE)

  const feedback = readFeedback(params, {
    success: {
      updated: 'Enquiry updated. The owner will see you are no longer looking at this room.',
    },
    error: {
      invalid: 'That enquiry could not be found.',
      'not-found': 'That room is no longer available in your enquiries.',
      update: 'We could not update that enquiry. Please try again.',
    },
  })

  const { data, error, count } = await supabase
    .from('enquiries')
    .select(
      'id, listing_id, source, status, created_at, updated_at, listings(id, title, area)',
      { count: 'exact' },
    )
    .eq('student_id', user.id)
    .order('updated_at', { ascending: false })
    .range(from, to)

  const rows = (data ?? []) as unknown as EnquiryRow[]
  const total = count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / DASHBOARD_PAGE_SIZE))

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="My enquiries"
        title={
          <>
            Every room you <em className="italic text-accent">reached out to.</em>
          </>
        }
        description="Each time you call, WhatsApp or message an owner, Roomi logs one enquiry here. Keep it updated so owners know whether you are still interested."
        actions={
          <ActionLink href="/student" variant="secondary">
            <Search className="size-4" aria-hidden />
            Find rooms
          </ActionLink>
        }
      />

      <FeedbackMessage feedback={feedback} />

      {error ? (
        <SectionError>
          We could not load your enquiries right now. Refresh the page to try again.
        </SectionError>
      ) : total === 0 ? (
        <EmptyState
          icon={<MessageSquare className="size-5" aria-hidden />}
          title="No enquiries yet"
          description="Open a room you like and tap Send enquiry, WhatsApp or Call owner. It will be logged here so you can keep track."
          action={
            <ActionLink href="/student">
              <Search className="size-4" aria-hidden />
              Browse rooms
            </ActionLink>
          }
        />
      ) : (
        <>
          <ul className="space-y-4">
            {rows.map((row) => {
              const listing = Array.isArray(row.listings) ? row.listings[0] : row.listings
              const meta = ENQUIRY_STATUS_META[row.status] ?? ENQUIRY_STATUS_META.new
              const SourceIcon = SOURCE_ICON[row.source] ?? MessageSquare
              const canWithdraw = row.status !== 'filled' && row.status !== 'not_interested'
              return (
                <li key={row.id}>
                  <Panel as="article">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Pill tone={meta.tone}>{meta.label}</Pill>
                          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
                            <SourceIcon className="size-3.5" aria-hidden />
                            {ENQUIRY_SOURCE_LABELS[row.source] ?? 'Enquiry'}
                          </span>
                        </div>
                        <h2 className="mt-3 break-words font-display text-xl font-medium leading-tight tracking-[-0.02em]">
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
                        {listing ? (
                          <p className="mt-1 text-xs text-muted">{listing.area}</p>
                        ) : null}
                        <p className="mt-2 text-xs leading-6 text-muted">{meta.description}</p>
                        <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-muted">
                          <CalendarClock className="size-3.5" aria-hidden />
                          Started {formatDate(row.created_at)} · Updated {formatDate(row.updated_at)}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {listing ? (
                          <Link
                            href={`/listings/${listing.id}`}
                            className={buttonClass('secondary')}
                          >
                            <ArrowUpRight className="size-3.5" aria-hidden />
                            View room
                          </Link>
                        ) : null}
                        {canWithdraw ? (
                          <form action={markEnquiryNotInterestedAction}>
                            <input type="hidden" name="enquiryId" value={row.id} />
                            <input type="hidden" name="returnTo" value="/student/enquiries" />
                            <SubmitButton variant="ghost" pendingLabel="Updating…">
                              <XCircle className="size-3.5" aria-hidden />
                              Not interested anymore
                            </SubmitButton>
                          </form>
                        ) : null}
                      </div>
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
              target > 1 ? `/student/enquiries?page=${target}` : '/student/enquiries'
            }
            ariaLabel="Enquiries pagination"
          />
        </>
      )}
    </div>
  )
}
