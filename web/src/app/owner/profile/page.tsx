import type { Metadata } from 'next'
import Link from 'next/link'
import { BadgeCheck, LifeBuoy, MessageSquareText, ShieldCheck } from 'lucide-react'
import { SUPPORT_TOPIC_LABELS, type SupportTopic } from '@roomi/shared'

import { Pagination } from '@/components/dashboard/pagination'
import { ProfilePanel, ProfileSettings } from '@/components/dashboard/profile-settings'
import {
  SupportRequestForm,
  VerificationRequestForm,
} from '@/components/dashboard/task-forms'
import { EmptyState, Pill, SectionError } from '@/components/dashboard/ui'
import { requireRole } from '@/lib/auth/session'
import { DASHBOARD_PAGE_SIZE, firstValue, pageRange, parsePage } from '@/lib/dashboard'
import { formatDate } from '@/lib/format'

export const metadata: Metadata = {
  title: 'Owner profile',
  description:
    'Your owner details, verification visit request, Roomi support requests and notification preferences.',
}

const VERIFICATION_META = {
  not_submitted: { label: 'Not verified', tone: 'neutral' },
  pending: { label: 'Visit pending', tone: 'warning' },
  verified: { label: 'Verified owner', tone: 'success' },
  rejected: { label: 'Visit not completed', tone: 'danger' },
} as const

interface SupportListingRef {
  id: string
  title: string
}

interface SupportRequestRow {
  id: string
  listing_id: string | null
  topic: string
  message: string
  status: string
  created_at: string
  listings: SupportListingRef | SupportListingRef[] | null
}

export default async function OwnerProfilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase, user, profile } = await requireRole('owner', '/owner/profile')
  const updated = firstValue(params.updated) === '1'
  const hasEmailIdentity =
    user.identities?.some((identity) => identity.provider === 'email') ?? false
  const supportPage = parsePage(firstValue(params.spage))
  const { from, to } = pageRange(supportPage, DASHBOARD_PAGE_SIZE)

  const [listingsResult, supportResult] = await Promise.all([
    supabase
      .from('listings')
      .select('id, title')
      .eq('owner_id', user.id)
      .order('updated_at', { ascending: false })
      .limit(100),
    supabase
      .from('support_requests')
      .select('id, listing_id, topic, message, status, created_at, listings(id, title)', {
        count: 'exact',
      })
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(from, to),
  ])

  const listings = (listingsResult.data ?? []) as Array<{ id: string; title: string }>
  const supportRequests = (supportResult.data ?? []) as unknown as SupportRequestRow[]
  const supportTotal = supportResult.count ?? 0
  const supportTotalPages = Math.max(1, Math.ceil(supportTotal / DASHBOARD_PAGE_SIZE))
  const verification =
    VERIFICATION_META[profile.id_verification_status] ?? VERIFICATION_META.not_submitted

  return (
    <ProfileSettings
      profile={profile}
      userId={user.id}
      email={user.email ?? ''}
      hasEmailIdentity={hasEmailIdentity}
      updated={updated}
      kicker="Owner profile"
      title={
        <>
          Your business, <em className="italic text-accent">verified.</em>
        </>
      }
      description="Keep your owner details current, request a verification visit so students see a trusted badge, and reach the Roomi team when you need help."
      homeHref="/owner"
      homeLabel="Back to owner overview"
    >
      <ProfilePanel
        id="verification-heading"
        icon={<BadgeCheck className="size-5" aria-hidden />}
        title="Owner verification"
        description="Roomi can visit your property in person. Verified owners get a badge on their approved listings, which helps students trust the room."
      >
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <Pill tone={verification.tone}>{verification.label}</Pill>
          {profile.verification_requested_at ? (
            <span className="text-xs text-muted">
              Last requested {formatDate(profile.verification_requested_at)}
            </span>
          ) : null}
        </div>
        <VerificationRequestForm status={profile.id_verification_status} />
        <ul className="mt-5 grid gap-2.5 sm:grid-cols-3">
          {[
            'Request a visit from this page — no payment is needed.',
            'Roomi contacts you to agree a convenient time at the property.',
            'Once verified, the badge appears on your approved listings.',
          ].map((item) => (
            <li
              key={item}
              className="flex items-start gap-2 rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3 text-xs leading-6 text-muted"
            >
              <ShieldCheck className="mt-1 size-3.5 shrink-0 text-success" aria-hidden />
              {item}
            </li>
          ))}
        </ul>
      </ProfilePanel>

      <ProfilePanel
        id="support-heading"
        icon={<LifeBuoy className="size-5" aria-hidden />}
        title="Contact Roomi support"
        description="Questions about a listing, a review, a payment or verification? Send the team a message and we will reply by email."
      >
        <SupportRequestForm listings={listings} />

        <section aria-labelledby="support-history-heading" className="mt-8 border-t border-foreground/10 pt-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3
                id="support-history-heading"
                className="inline-flex items-center gap-2 font-display text-xl font-medium leading-tight tracking-[-0.02em]"
              >
                <MessageSquareText className="size-4 text-accent" aria-hidden />
                Your messages to Roomi
              </h3>
              <p className="mt-1 text-xs text-muted">
                Only you and the Roomi team can see these requests.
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
                Your support history could not be loaded right now. Refresh the page to try again.
              </SectionError>
            </div>
          ) : supportTotal === 0 ? (
            <div className="mt-4">
              <EmptyState
                icon={<LifeBuoy className="size-5" aria-hidden />}
                title="No support requests yet"
                description="Messages you send with the form above will appear here with their status so you can track the reply."
              />
            </div>
          ) : (
            <>
              <ul className="mt-4 space-y-3">
                {supportRequests.map((request) => {
                  const listing = Array.isArray(request.listings)
                    ? request.listings[0]
                    : request.listings
                  const topicLabel =
                    SUPPORT_TOPIC_LABELS[request.topic as SupportTopic] ?? 'Support request'
                  const resolved = request.status === 'resolved'
                  return (
                    <li
                      key={request.id}
                      className="rounded-2xl border border-foreground/10 bg-background/40 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Pill tone={resolved ? 'success' : 'warning'}>
                            {resolved ? 'Resolved' : 'Open'}
                          </Pill>
                          <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                            {topicLabel}
                          </span>
                        </div>
                        <span className="text-[11px] text-muted">
                          Sent {formatDate(request.created_at)}
                        </span>
                      </div>
                      {listing ? (
                        <p className="mt-2 text-xs text-muted">
                          About{' '}
                          <Link
                            href={`/owner/listings/${listing.id}`}
                            className="font-medium text-foreground underline underline-offset-4 hover:text-accent-strong"
                          >
                            {listing.title}
                          </Link>
                        </p>
                      ) : null}
                      <p className="mt-2 whitespace-pre-line break-words text-sm leading-6 text-foreground/85">
                        {request.message}
                      </p>
                    </li>
                  )
                })}
              </ul>
              <Pagination
                page={Math.min(supportPage, supportTotalPages)}
                totalPages={supportTotalPages}
                makeHref={(target) =>
                  target > 1 ? `/owner/profile?spage=${target}` : '/owner/profile'
                }
                ariaLabel="Support requests pagination"
              />
            </>
          )}
        </section>
      </ProfilePanel>
    </ProfileSettings>
  )
}
