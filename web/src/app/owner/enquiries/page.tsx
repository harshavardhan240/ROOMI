import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowUpRight,
  CalendarClock,
  MessageSquare,
  Phone,
  ShieldCheck,
  UserRound,
} from 'lucide-react'
import {
  ENQUIRY_SOURCE_LABELS,
  ENQUIRY_STATUS_META,
  OWNER_ENQUIRY_STATUSES,
  type EnquirySource,
  type EnquiryStatus,
} from '@roomi/shared'

import { updateEnquiryStatusAction } from '@/actions/owner'
import { FeedbackMessage } from '@/components/dashboard/feedback'
import { SubmitButton } from '@/components/dashboard/form-controls'
import { Pagination } from '@/components/dashboard/pagination'
import {
  DashboardPageHeader,
  EmptyState,
  Panel,
  Pill,
  SectionError,
} from '@/components/dashboard/ui'
import { FormMessage } from '@/components/ui/form-message'
import { inputClass, labelClass } from '@/components/ui/form-field'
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
  title: 'Enquiries',
  description: 'Every student who contacted you about a room, with the contact method and time.',
}

interface EnquiryListing {
  id: string
  title: string
  area: string
}

interface OwnerEnquiryRow {
  id: string
  listing_id: string
  source: EnquirySource
  status: EnquiryStatus
  student_first_name: string
  student_year: string | null
  created_at: string
  updated_at: string
  listings: EnquiryListing | EnquiryListing[] | null
}

const SOURCE_ICON: Record<EnquirySource, typeof Phone> = {
  call: Phone,
  whatsapp: MessageSquare,
  message: MessageSquare,
}

export default async function OwnerEnquiriesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase, user } = await requireRole('owner', '/owner/enquiries')
  const page = parsePage(firstValue(params.page))
  const { from, to } = pageRange(page, DASHBOARD_PAGE_SIZE)

  const feedback = readFeedback(params, {
    success: {
      'enquiry-updated': 'Enquiry status updated.',
    },
    error: {
      'invalid-status': 'Choose a valid enquiry status.',
      'not-found': 'That enquiry could not be found for your listings.',
      update: 'We could not update that enquiry. Please try again.',
    },
  })

  const { data, error, count } = await supabase
    .from('enquiries')
    .select(
      'id, listing_id, source, status, student_first_name, student_year, created_at, updated_at, listings(id, title, area)',
      { count: 'exact' },
    )
    .eq('owner_id', user.id)
    .order('created_at', { ascending: false })
    .range(from, to)

  const rows = (data ?? []) as unknown as OwnerEnquiryRow[]
  const total = count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / DASHBOARD_PAGE_SIZE))

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="Enquiries"
        title={
          <>
            Students who <em className="italic text-accent">reached out.</em>
          </>
        }
        description="Every call, WhatsApp tap or message from a student lands here. Move each lead from new to contacted, visited and filled as you talk to them."
      />

      <FeedbackMessage feedback={feedback} />

      <FormMessage tone="info">
        Student privacy: Roomi shares only a student&apos;s first name, college year, the listing
        and when they reached out. Phone numbers and email addresses are never shown here — reply
        using the contact method they chose.
      </FormMessage>

      {error ? (
        <SectionError>
          We could not load your enquiries right now. Refresh the page to try again.
        </SectionError>
      ) : total === 0 ? (
        <EmptyState
          icon={<MessageSquare className="size-5" aria-hidden />}
          title="No enquiries yet"
          description="Once your listing is approved and live, students who call, WhatsApp or message you will show up here with their first name and year."
        />
      ) : (
        <>
          <ul className="space-y-4">
            {rows.map((row) => {
              const listing = Array.isArray(row.listings) ? row.listings[0] : row.listings
              const meta = ENQUIRY_STATUS_META[row.status] ?? ENQUIRY_STATUS_META.new
              const SourceIcon = SOURCE_ICON[row.source] ?? MessageSquare
              const currentStatus = (OWNER_ENQUIRY_STATUSES as readonly string[]).includes(
                row.status,
              )
                ? row.status
                : ''
              return (
                <li key={row.id}>
                  <Panel as="article">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Pill tone={meta.tone}>{meta.label}</Pill>
                          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
                            <SourceIcon className="size-3.5" aria-hidden />
                            {ENQUIRY_SOURCE_LABELS[row.source] ?? 'Enquiry'}
                          </span>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <h2 className="inline-flex items-center gap-2 font-display text-xl font-medium leading-tight tracking-[-0.02em]">
                            <UserRound className="size-4 text-accent" aria-hidden />
                            {row.student_first_name}
                          </h2>
                          {row.student_year ? (
                            <span className="text-xs text-muted">{row.student_year}</span>
                          ) : null}
                        </div>

                        <p className="mt-2 text-sm leading-6 text-muted">
                          Interested in{' '}
                          {listing ? (
                            <Link
                              href={`/owner/listings/${listing.id}`}
                              className="font-medium text-foreground underline underline-offset-4 hover:text-accent-strong"
                            >
                              {listing.title}
                            </Link>
                          ) : (
                            'a listing no longer in your workspace'
                          )}
                          {listing?.area ? ` · ${listing.area}` : ''}
                        </p>

                        <p className="mt-2 inline-flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                          <CalendarClock className="size-3.5" aria-hidden />
                          First contact {formatDate(row.created_at)} · Last activity{' '}
                          {formatDate(row.updated_at)}
                        </p>

                        {row.status === 'not_interested' ? (
                          <p className="mt-2 text-xs text-danger">
                            The student marked this enquiry as no longer interested.
                          </p>
                        ) : (
                          <p className="mt-2 text-xs leading-6 text-muted">{meta.description}</p>
                        )}
                      </div>

                      <form
                        action={updateEnquiryStatusAction}
                        className="w-full shrink-0 rounded-2xl border border-foreground/10 bg-background/40 p-4 lg:w-64"
                      >
                        <input type="hidden" name="enquiryId" value={row.id} />
                        <input type="hidden" name="returnTo" value="/owner/enquiries" />
                        <label htmlFor={`enquiry-status-${row.id}`} className={labelClass}>
                          Lead status
                        </label>
                        <select
                          id={`enquiry-status-${row.id}`}
                          name="status"
                          required
                          defaultValue={currentStatus}
                          className={`${inputClass} mt-2`}
                        >
                          <option value="" disabled>
                            Choose status
                          </option>
                          {OWNER_ENQUIRY_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {ENQUIRY_STATUS_META[status].label}
                            </option>
                          ))}
                        </select>
                        <div className="mt-3">
                          <SubmitButton
                            variant="secondary"
                            pendingLabel="Updating…"
                            className="w-full"
                          >
                            Update status
                          </SubmitButton>
                        </div>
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
              target > 1 ? `/owner/enquiries?page=${target}` : '/owner/enquiries'
            }
            ariaLabel="Enquiries pagination"
          />
        </>
      )}

      <p className="inline-flex items-center gap-2 text-xs leading-6 text-muted">
        <ShieldCheck className="size-3.5 shrink-0" aria-hidden />
        Prefer not to share your personal number? Keep replies inside Roomi and update the lead
        status after each conversation.
        <ArrowUpRight className="size-3 shrink-0" aria-hidden />
      </p>
    </div>
  )
}
