import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowUpRight,
  BadgeCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  DoorOpen,
  Eye,
  MessageSquare,
  Plus,
  Sparkles,
  Wallet,
} from 'lucide-react'
import {
  ENQUIRY_SOURCE_LABELS,
  ENQUIRY_STATUS_META,
  type EnquirySource,
  type EnquiryStatus,
} from '@roomi/shared'

import { FeedbackMessage } from '@/components/dashboard/feedback'
import {
  ActionLink,
  DashboardPageHeader,
  EmptyState,
  Panel,
  Pill,
  SectionError,
  StatCard,
} from '@/components/dashboard/ui'
import { isOnboardingComplete, requireRole } from '@/lib/auth/session'
import { isoDaysAgo, readFeedback } from '@/lib/dashboard'
import { formatDate, formatRent } from '@/lib/format'

export const metadata: Metadata = {
  title: 'Owner overview',
  description: 'Your listings, vacant beds, enquiries this week and what needs attention.',
}

interface OwnerOverviewListing {
  id: string
  title: string
  area: string
  status: 'draft' | 'pending' | 'approved' | 'rejected' | 'hidden'
  is_available: boolean
  vacant_beds: number
  total_beds: number
  monthly_rent: number
  rejection_reason: string | null
  updated_at: string
  is_featured: boolean
  featured_until: string | null
}

interface RecentEnquiryRow {
  id: string
  listing_id: string
  source: EnquirySource
  status: EnquiryStatus
  student_first_name: string
  student_year: string | null
  created_at: string
  listings: { id: string; title: string } | Array<{ id: string; title: string }> | null
}

export default async function OwnerOverviewPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase, user, profile } = await requireRole('owner', '/owner')

  const feedback = readFeedback(params, {
    success: {
      onboarded: 'Welcome to Roomi. Your owner workspace is ready.',
      'enquiry-updated': 'Enquiry status updated.',
    },
    error: {
      'not-found': 'That record could not be found in your workspace.',
    },
  })

  const weekAgo = isoDaysAgo(7)

  const [listingsResult, weekEnquiriesResult, newEnquiriesResult, recentResult] =
    await Promise.all([
      supabase
        .from('listings')
        .select(
          'id, title, area, status, is_available, vacant_beds, total_beds, monthly_rent, rejection_reason, updated_at, is_featured, featured_until',
        )
        .eq('owner_id', user.id)
        .order('updated_at', { ascending: false })
        .limit(100),
      supabase
        .from('enquiries')
        .select('id', { count: 'exact', head: true })
        .eq('owner_id', user.id)
        .gte('created_at', weekAgo),
      supabase
        .from('enquiries')
        .select('id', { count: 'exact', head: true })
        .eq('owner_id', user.id)
        .eq('status', 'new'),
      supabase
        .from('enquiries')
        .select(
          'id, listing_id, source, status, student_first_name, student_year, created_at, listings(id, title)',
        )
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5),
    ])

  const listings = (listingsResult.data ?? []) as unknown as OwnerOverviewListing[]
  const pendingListings = listings.filter((listing) => listing.status === 'pending')
  const rejectedListings = listings.filter((listing) => listing.status === 'rejected')
  const draftListings = listings.filter((listing) => listing.status === 'draft')
  const approvedListings = listings.filter((listing) => listing.status === 'approved')
  const activeListings = approvedListings.filter(
    (listing) => listing.is_available && listing.vacant_beds > 0,
  )
  const vacantRooms = activeListings.length
  const vacantBeds = approvedListings.reduce((total, listing) => total + listing.vacant_beds, 0)
  const weekEnquiries = weekEnquiriesResult.count ?? 0
  const newEnquiries = newEnquiriesResult.count ?? 0
  const recentEnquiries = (recentResult.data ?? []) as unknown as RecentEnquiryRow[]

  const todoItems: Array<{
    key: string
    href: string
    title: string
    detail: string
    tone: 'accent' | 'warning' | 'danger' | 'neutral'
  }> = []

  if (!isOnboardingComplete(profile)) {
    todoItems.push({
      key: 'profile',
      href: '/onboarding',
      title: 'Finish your owner profile',
      detail: 'Add your business name, phone and property basics so students know who they are talking to.',
      tone: 'accent',
    })
  }
  if (pendingListings.length > 0) {
    todoItems.push({
      key: 'pending',
      href: '/owner/listings?status=pending',
      title: `${pendingListings.length} listing${pendingListings.length === 1 ? '' : 's'} waiting for Roomi review`,
      detail: 'Roomi checks new and edited listings before students can see them.',
      tone: 'warning',
    })
  }
  for (const listing of rejectedListings.slice(0, 2)) {
    todoItems.push({
      key: `rejected-${listing.id}`,
      href: `/owner/listings/${listing.id}`,
      title: `Fix and resubmit “${listing.title}”`,
      detail: listing.rejection_reason
        ? `Roomi said: ${listing.rejection_reason}`
        : 'Update the listing and submit it for review again.',
      tone: 'danger',
    })
  }
  for (const listing of draftListings.slice(0, 2)) {
    todoItems.push({
      key: `draft-${listing.id}`,
      href: `/owner/listings/${listing.id}`,
      title: `Finish draft “${listing.title}”`,
      detail: 'Complete the remaining steps and submit it for review.',
      tone: 'neutral',
    })
  }
  if (newEnquiries > 0) {
    todoItems.push({
      key: 'enquiries',
      href: '/owner/enquiries',
      title: `Reply to ${newEnquiries} new enquir${newEnquiries === 1 ? 'y' : 'ies'}`,
      detail: 'Students are waiting to hear from you about a room.',
      tone: 'warning',
    })
  }
  if (profile.id_verification_status === 'not_submitted' && approvedListings.length > 0) {
    todoItems.push({
      key: 'verification',
      href: '/owner/profile',
      title: 'Request an owner verification visit',
      detail: 'Verified owners get a badge on their live listings.',
      tone: 'neutral',
    })
  } else if (profile.id_verification_status === 'pending') {
    todoItems.push({
      key: 'verification-pending',
      href: '/owner/profile',
      title: 'Verification visit pending',
      detail: 'Roomi will contact you to schedule the visit.',
      tone: 'neutral',
    })
  }

  const listingsError = Boolean(listingsResult.error)
  const enquiriesError =
    Boolean(weekEnquiriesResult.error) ||
    Boolean(newEnquiriesResult.error) ||
    Boolean(recentResult.error)

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="Owner overview"
        title={
          <>
            Your rooms, <em className="italic text-accent">at a glance.</em>
          </>
        }
        description="See which rooms are live, how many beds are open, who reached out this week and what needs your attention next."
        actions={
          <>
            <ActionLink href="/owner/listings/new">
              <Plus className="size-4" aria-hidden />
              Add a listing
            </ActionLink>
            <ActionLink href="/owner/enquiries" variant="secondary">
              <MessageSquare className="size-4" aria-hidden />
              Enquiries
            </ActionLink>
          </>
        }
      />

      <FeedbackMessage feedback={feedback} />

      {listingsError || enquiriesError ? (
        <SectionError>
          Some of your overview numbers could not be loaded right now. Refresh the page to try
          again.
        </SectionError>
      ) : null}

      <section aria-label="Your numbers" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active listings"
          value={activeListings.length}
          hint={`${approvedListings.length} approved · ${vacantRooms} with vacant beds`}
          icon={<DoorOpen className="size-4" aria-hidden />}
        />
        <StatCard
          label="Vacant beds"
          value={vacantBeds}
          hint={`across ${approvedListings.length} approved listing${approvedListings.length === 1 ? '' : 's'}`}
          icon={<BadgeCheck className="size-4" aria-hidden />}
          tone="success"
        />
        <StatCard
          label="Enquiries this week"
          value={weekEnquiries}
          hint={
            newEnquiries > 0
              ? `${newEnquiries} still marked new`
              : 'No new enquiries waiting'
          }
          icon={<MessageSquare className="size-4" aria-hidden />}
          tone="warning"
        />
        <StatCard
          label="Pending approval"
          value={pendingListings.length}
          hint={
            pendingListings.length > 0
              ? 'Waiting for Roomi to review'
              : 'Nothing waiting for review'
          }
          icon={<Clock className="size-4" aria-hidden />}
          tone="accent"
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] xl:items-start">
        <div className="space-y-6">
          <section aria-labelledby="pending-approvals-heading">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
                  Pending approval
                </p>
                <h2
                  id="pending-approvals-heading"
                  className="mt-1.5 font-display text-2xl font-medium leading-tight tracking-[-0.025em]"
                >
                  Listings in review
                </h2>
              </div>
              <Link
                href="/owner/listings?status=pending"
                className="text-xs font-semibold text-muted underline underline-offset-4 hover:text-foreground"
              >
                View all listings
              </Link>
            </div>

            {pendingListings.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-foreground/20 bg-background/35 px-4 py-5 text-sm leading-6 text-muted">
                No listings are waiting for review right now. When you submit a new or edited
                room, it will appear here until Roomi approves it.
              </p>
            ) : (
              <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                {pendingListings.slice(0, 4).map((listing) => (
                  <li key={listing.id} className="min-w-0">
                    <article className="flex h-full flex-col rounded-[1.5rem] border border-warning/25 bg-surface/85 p-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Pill tone="warning">
                          <Clock className="size-3" aria-hidden />
                          In review
                        </Pill>
                        {listing.area ? (
                          <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                            {listing.area}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="mt-3 break-words font-display text-xl font-medium leading-tight tracking-[-0.02em]">
                        {listing.title}
                      </h3>
                      <p className="mt-2 text-sm text-muted">
                        {formatRent(listing.monthly_rent)} / month · updated{' '}
                        {formatDate(listing.updated_at)}
                      </p>
                      <div className="mt-auto pt-4">
                        <ActionLink
                          href={`/owner/listings/${listing.id}`}
                          variant="secondary"
                          className="min-h-10 px-4 py-2 text-[11px]"
                        >
                          <ArrowUpRight className="size-3.5" aria-hidden />
                          Open listing
                        </ActionLink>
                      </div>
                    </article>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="recent-enquiries-heading">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
                  Latest leads
                </p>
                <h2
                  id="recent-enquiries-heading"
                  className="mt-1.5 font-display text-2xl font-medium leading-tight tracking-[-0.025em]"
                >
                  Recent enquiries
                </h2>
              </div>
              <Link
                href="/owner/enquiries"
                className="text-xs font-semibold text-muted underline underline-offset-4 hover:text-foreground"
              >
                Manage all enquiries
              </Link>
            </div>

            {recentResult.error ? (
              <div className="mt-4">
                <SectionError>
                  Recent enquiries could not be loaded right now. Refresh the page to try again.
                </SectionError>
              </div>
            ) : recentEnquiries.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  icon={<MessageSquare className="size-5" aria-hidden />}
                  title="No enquiries yet"
                  description="When a student calls, WhatsApps or messages you about a room, their first name, year and the listing will show up here."
                  action={<ActionLink href="/owner/listings">Review my listings</ActionLink>}
                />
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {recentEnquiries.map((enquiry) => {
                  const listing = Array.isArray(enquiry.listings)
                    ? enquiry.listings[0]
                    : enquiry.listings
                  const meta = ENQUIRY_STATUS_META[enquiry.status] ?? ENQUIRY_STATUS_META.new
                  return (
                    <li
                      key={enquiry.id}
                      className="flex flex-col gap-3 rounded-2xl border border-foreground/10 bg-surface/85 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-medium text-foreground/95">
                            {enquiry.student_first_name}
                            {enquiry.student_year ? ` · ${enquiry.student_year}` : ''}
                          </p>
                          <Pill tone={meta.tone}>{meta.label}</Pill>
                        </div>
                        <p className="mt-1 truncate text-xs text-muted">
                          {listing ? listing.title : 'Listing no longer public'} ·{' '}
                          {ENQUIRY_SOURCE_LABELS[enquiry.source] ?? 'Enquiry'} ·{' '}
                          {formatDate(enquiry.created_at)}
                        </p>
                      </div>
                      <Link
                        href="/owner/enquiries"
                        className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-accent-strong underline underline-offset-4 hover:text-foreground"
                      >
                        Open
                        <ArrowUpRight className="size-3.5" aria-hidden />
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <Panel>
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
                <ClipboardList className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="font-display text-2xl font-medium leading-tight tracking-[-0.025em]">
                  To-do list
                </h2>
                <p className="mt-1 text-xs text-muted">
                  {todoItems.length > 0
                    ? `${todoItems.length} thing${todoItems.length === 1 ? '' : 's'} need${todoItems.length === 1 ? 's' : ''} attention`
                    : 'Everything is up to date'}
                </p>
              </div>
            </div>

            {todoItems.length === 0 ? (
              <p className="mt-4 inline-flex items-start gap-2 rounded-2xl border border-success/25 bg-success/[0.07] px-4 py-3 text-sm leading-6 text-foreground/85">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                You are all caught up. New enquiries and listing reviews will show up here.
              </p>
            ) : (
              <ul className="mt-4 space-y-2.5">
                {todoItems.map((item) => (
                  <li key={item.key}>
                    <Link
                      href={item.href}
                      className="flex items-start justify-between gap-3 rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3 transition-colors hover:border-accent/40"
                    >
                      <span className="min-w-0">
                        <span className="block text-sm font-medium leading-6 text-foreground/95">
                          {item.title}
                        </span>
                        <span className="mt-0.5 block text-xs leading-5 text-muted">
                          {item.detail}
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
            <h2 className="font-display text-2xl font-medium leading-tight tracking-[-0.025em]">
              Grow your reach
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-muted">
              Put your best room in front of more students and keep an eye on what is working.
            </p>
            <ul className="mt-4 space-y-2.5">
              <li>
                <Link
                  href="/owner/promote"
                  className="flex items-center justify-between gap-3 rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3 text-sm text-foreground/90 transition-colors hover:border-accent/40 hover:text-accent-strong"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Sparkles className="size-4 text-accent" aria-hidden />
                    Promote a listing
                  </span>
                  <ArrowUpRight className="size-4 text-muted" aria-hidden />
                </Link>
              </li>
              <li>
                <Link
                  href="/owner/analytics"
                  className="flex items-center justify-between gap-3 rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3 text-sm text-foreground/90 transition-colors hover:border-accent/40 hover:text-accent-strong"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Eye className="size-4 text-accent" aria-hidden />
                    View listing analytics
                  </span>
                  <ArrowUpRight className="size-4 text-muted" aria-hidden />
                </Link>
              </li>
              <li>
                <Link
                  href="/owner/payments"
                  className="flex items-center justify-between gap-3 rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3 text-sm text-foreground/90 transition-colors hover:border-accent/40 hover:text-accent-strong"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Wallet className="size-4 text-accent" aria-hidden />
                    Payments and receipts
                  </span>
                  <ArrowUpRight className="size-4 text-muted" aria-hidden />
                </Link>
              </li>
            </ul>
          </Panel>
        </div>
      </div>
    </div>
  )
}
