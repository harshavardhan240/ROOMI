import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, CalendarClock, CheckCircle2, MessageSquare, ShieldCheck } from 'lucide-react'
import {
  INQUIRY_STATUS_META,
  inquiryStatusMeta,
  isInquiryStatus,
  nextInquiryStatus,
  type InquiryStatus,
} from '@roomi/shared'

import { updateInquiryStatusAction } from '@/actions/inquiries'
import { UserAvatar } from '@/components/auth/user-avatar'
import { FeedbackMessage } from '@/components/dashboard/feedback'
import { SubmitButton } from '@/components/dashboard/form-controls'
import { ListingPhoto } from '@/components/dashboard/listing-tile'
import { Pagination } from '@/components/dashboard/pagination'
import {
  DashboardPageHeader,
  EmptyState,
  Panel,
  Pill,
  SectionError,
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

export const metadata: Metadata = {
  title: 'Inquiries',
  description: 'Async inquiries students sent from your room pages. Reply and track status.',
}

interface InquiryListing {
  id: string
  title: string
  area: string
  listing_photos?: Array<{
    path: string
    display_order: number | null
    created_at?: string | null
  }> | null
}

interface OwnerInquiryRow {
  id: string
  listing_id: string
  tenant_id: string
  message: string
  status: string
  created_at: string
  updated_at: string
  listings: InquiryListing | InquiryListing[] | null
}

interface TenantProfile {
  id: string
  full_name: string | null
  avatar_url: string | null
}

export default async function OwnerInquiriesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase } = await requireRole('owner', '/owner/inquiries')
  const page = parsePage(firstValue(params.page))
  const { from, to } = pageRange(page, DASHBOARD_PAGE_SIZE)
  const returnTo = page > 1 ? `/owner/inquiries?page=${page}` : '/owner/inquiries'

  const feedback = readFeedback(params, {
    success: {
      'inquiry-updated': 'Inquiry status updated.',
    },
    error: {
      'invalid-status': 'Inquiries move forward one step at a time: new, then contacted, then closed.',
      'not-found': 'That inquiry could not be found for your listings.',
      update: 'We could not update that inquiry. Please try again.',
    },
  })

  const { data, error, count } = await supabase
    .from('inquiries')
    .select(
      'id, listing_id, tenant_id, message, status, created_at, updated_at, listings(id, title, area, listing_photos(path, display_order, created_at))',
      { count: 'exact' },
    )
    .order('created_at', { ascending: false })
    .range(from, to)

  const rows = (data ?? []) as unknown as OwnerInquiryRow[]
  const total = count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / DASHBOARD_PAGE_SIZE))

  const tenantIds = [...new Set(rows.map((row) => row.tenant_id))]
  const tenants = new Map<string, TenantProfile>()
  if (tenantIds.length > 0) {
    const { data: profiles, error: profilesError } = await supabase
      .from('public_profiles')
      .select('id, full_name, avatar_url')
      .in('id', tenantIds)
    if (profilesError) {
      console.error('[owner/inquiries] tenant profiles load failed:', profilesError.code)
    } else {
      for (const profile of (profiles ?? []) as TenantProfile[]) {
        tenants.set(profile.id, profile)
      }
    }
  }

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="Inquiries"
        title={
          <>
            Student inquiries, <em className="italic text-accent">in one place.</em>
          </>
        }
        description="Messages students sent from your room pages. Reply inside Roomi, then move each inquiry from new to contacted to closed."
        actions={
          <Link
            href="/owner/enquiries"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/25 px-5 py-2.5 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
          >
            Call &amp; WhatsApp leads
            <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        }
      />

      <FeedbackMessage feedback={feedback} />

      <FormMessage tone="info">
        Student privacy: Roomi shows only the student&apos;s name, the room and their message. Phone
        numbers and email addresses are never shown here.
      </FormMessage>

      {error ? (
        <SectionError>
          We could not load your inquiries right now. Refresh the page to try again.
        </SectionError>
      ) : total === 0 ? (
        <EmptyState
          icon={<MessageSquare className="size-5" aria-hidden />}
          title="No inquiries yet"
          description="Once your approved listing is live, students who send an inquiry from the room page will show up here with their message."
        />
      ) : (
        <>
          <ul className="space-y-4">
            {rows.map((row) => {
              const listing = Array.isArray(row.listings) ? row.listings[0] : row.listings
              const tenant = tenants.get(row.tenant_id)
              const displayName = tenant?.full_name?.trim() || 'Student'
              const meta = inquiryStatusMeta(row.status)
              const nextStatus = isInquiryStatus(row.status)
                ? nextInquiryStatus(row.status as InquiryStatus)
                : null
              return (
                <li key={row.id}>
                  <Panel as="article">
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
                      <div className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-2xl border border-foreground/10 bg-surface-raised sm:w-40">
                        {listing ? (
                          <ListingPhoto listing={listing} />
                        ) : (
                          <div className="absolute inset-0 grid place-items-center text-[10px] uppercase tracking-[0.14em] text-muted">
                            No photo
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Pill tone={meta.tone}>{meta.label}</Pill>
                          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
                            <CalendarClock className="size-3.5" aria-hidden />
                            Sent {formatDate(row.created_at)}
                          </span>
                        </div>

                        <div className="mt-3 flex items-center gap-3">
                          {tenant?.avatar_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={tenant.avatar_url}
                              alt=""
                              loading="lazy"
                              className="size-9 shrink-0 rounded-full border border-foreground/10 object-cover"
                            />
                          ) : (
                            <UserAvatar userId={row.tenant_id} name={displayName} />
                          )}
                          <div className="min-w-0">
                            <h2 className="truncate font-display text-xl font-medium leading-tight tracking-[-0.02em]">
                              {displayName}
                            </h2>
                            <p className="mt-0.5 text-xs text-muted">
                              {listing ? (
                                <>
                                  About{' '}
                                  <Link
                                    href={`/owner/listings/${listing.id}`}
                                    className="font-medium text-foreground underline underline-offset-4 hover:text-accent-strong"
                                  >
                                    {listing.title}
                                  </Link>
                                  {listing.area ? ` · ${listing.area}` : ''}
                                </>
                              ) : (
                                'About a listing no longer in your workspace'
                              )}
                            </p>
                          </div>
                        </div>

                        <p className="mt-4 whitespace-pre-line break-words rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3.5 text-sm leading-7 text-foreground/85">
                          {row.message}
                        </p>

                        <p className="mt-2 text-xs leading-6 text-muted">{meta.description}</p>
                      </div>

                      <div className="w-full shrink-0 rounded-2xl border border-foreground/10 bg-background/40 p-4 lg:w-56">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                          Status
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <Pill tone={meta.tone}>{meta.label}</Pill>
                          {nextStatus ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                              <ArrowRight className="size-3" aria-hidden />
                              {INQUIRY_STATUS_META[nextStatus].label}
                            </span>
                          ) : null}
                        </div>
                        {nextStatus ? (
                          <form action={updateInquiryStatusAction} className="mt-3">
                            <input type="hidden" name="inquiryId" value={row.id} />
                            <input type="hidden" name="status" value={nextStatus} />
                            <input type="hidden" name="returnTo" value={returnTo} />
                            <SubmitButton
                              variant="secondary"
                              pendingLabel="Updating…"
                              className="w-full"
                            >
                              Mark as {INQUIRY_STATUS_META[nextStatus].label.toLowerCase()}
                            </SubmitButton>
                          </form>
                        ) : (
                          <p className="mt-3 inline-flex items-center gap-1.5 text-[11px] leading-5 text-muted">
                            <CheckCircle2 className="size-3.5 text-success" aria-hidden />
                            No further action needed.
                          </p>
                        )}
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
              target > 1 ? `/owner/inquiries?page=${target}` : '/owner/inquiries'
            }
            ariaLabel="Inquiries pagination"
          />
        </>
      )}

      <p className="inline-flex items-start gap-2 text-xs leading-6 text-muted">
        <ShieldCheck className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Keep replies inside Roomi for your safety. The student&apos;s phone number and email stay
        private, and so do yours.
      </p>
    </div>
  )
}
