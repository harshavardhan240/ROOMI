import type { Metadata } from 'next'
import Link from 'next/link'
import { CheckCircle2, Megaphone, ShieldCheck, Sparkles, Star } from 'lucide-react'
import { PROMOTION_PLANS } from '@roomi/shared'

import { PromoteCheckout } from '@/components/owner/promote-checkout'
import { FeedbackMessage } from '@/components/dashboard/feedback'
import {
  DashboardPageHeader,
  EmptyState,
  Panel,
  Pill,
  SectionError,
} from '@/components/dashboard/ui'
import { requireRole } from '@/lib/auth/session'
import { readFeedback } from '@/lib/dashboard'
import { serverEnv } from '@/lib/env/server'
import { formatDate } from '@/lib/format'

export const metadata: Metadata = {
  title: 'Promote',
  description: 'Feature an approved Roomi listing in Scout results and the student home feed.',
}

interface PromotionListingRow {
  id: string
  title: string
  status: string
  area: string
  is_featured: boolean
  featured_until: string | null
}

const STEPS = [
  {
    title: 'Pick an approved listing',
    body: 'Only rooms that Roomi has approved can be featured. Drafts and listings in review stay out of promotion.',
  },
  {
    title: 'Choose 30 or 90 days',
    body: 'Featured rooms sit at the top of Scout results and appear in the featured shelf on the student home feed.',
  },
  {
    title: 'Pay securely through Razorpay',
    body: 'Checkout opens in Razorpay. Featured placement turns on only after Razorpay confirms the payment to Roomi.',
  },
] as const

export default async function OwnerPromotePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase, user } = await requireRole('owner', '/owner/promote')

  const feedback = readFeedback(params, {
    success: {
      'promotion-active': 'Featured placement is active on your listing.',
    },
    error: {
      'not-found': 'That listing could not be found for your account.',
    },
  })

  const { data, error } = await supabase
    .from('listings')
    .select('id, title, status, area, is_featured, featured_until')
    .eq('owner_id', user.id)
    .order('updated_at', { ascending: false })
    .limit(100)

  const listings = (data ?? []) as PromotionListingRow[]
  const approvedListings = listings
    .filter((listing) => listing.status === 'approved')
    .map((listing) => ({ id: listing.id, title: listing.title }))
  const featuredListings = listings.filter((listing) => listing.is_featured)

  const configured = Boolean(
    serverEnv.razorpayKeyId && serverEnv.razorpayKeySecret && serverEnv.razorpayWebhookSecret,
  )

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="Promote"
        title={
          <>
            Put your best room <em className="italic text-accent">in the spotlight.</em>
          </>
        }
        description="Featured listings show first when students browse Scout and on the featured shelf of their home feed. Choose a plan for an approved listing below."
        actions={
          <Link
            href="/owner/payments"
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/25 px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
          >
            Payments and receipts
          </Link>
        }
      />

      <FeedbackMessage feedback={feedback} />

      {error ? (
        <SectionError>
          We could not load your listings right now. Refresh the page to try again.
        </SectionError>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] xl:items-start">
          <Panel>
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
                <Megaphone className="size-5" aria-hidden />
              </span>
              <div>
                <h2 className="font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                  Feature a listing
                </h2>
                <p className="mt-1.5 text-sm leading-6 text-muted">
                  Pick a live room and a plan. You can promote more than one listing at a time.
                </p>
              </div>
            </div>

            <div className="mt-6">
              {approvedListings.length === 0 ? (
                <EmptyState
                  icon={<Sparkles className="size-5" aria-hidden />}
                  title="No approved listings yet"
                  description="Once Roomi approves one of your listings, come back here to feature it in front of more students."
                  action={
                    <Link
                      href="/owner/listings"
                      className="inline-flex min-h-11 items-center rounded-full border border-foreground/25 px-5 py-2.5 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
                    >
                      Review my listings
                    </Link>
                  }
                />
              ) : (
                <PromoteCheckout listings={approvedListings} configured={configured} />
              )}
            </div>
          </Panel>

          <div className="space-y-6">
            <Panel>
              <h2 className="font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                Featured status
              </h2>
              <p className="mt-1.5 text-sm leading-6 text-muted">
                Current placement across your listings.
              </p>

              {featuredListings.length === 0 ? (
                <p className="mt-4 rounded-2xl border border-dashed border-foreground/20 bg-background/35 px-4 py-4 text-sm leading-6 text-muted">
                  None of your listings are featured right now.
                </p>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {featuredListings.map((listing) => (
                    <li
                      key={listing.id}
                      className="rounded-2xl border border-accent/25 bg-accent/[0.06] px-4 py-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Link
                          href={`/owner/listings/${listing.id}`}
                          className="min-w-0 break-words text-sm font-medium text-foreground/95 hover:text-accent-strong"
                        >
                          {listing.title}
                        </Link>
                        <Pill tone="accent">
                          <Star className="size-3" aria-hidden />
                          Featured
                        </Pill>
                      </div>
                      <p className="mt-1.5 text-xs text-muted">
                        {listing.area ? `${listing.area} · ` : ''}
                        {listing.featured_until
                          ? `Featured until ${formatDate(listing.featured_until)}`
                          : 'Featured placement active'}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>

            <Panel>
              <h2 className="font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                Plans and pricing
              </h2>
              <ul className="mt-4 space-y-3">
                {PROMOTION_PLANS.map((plan) => (
                  <li
                    key={plan.planType}
                    className="rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground/95">{plan.label}</p>
                      <p className="font-display text-xl font-medium tracking-[-0.02em] text-accent-strong">
                        {plan.priceLabel}
                      </p>
                    </div>
                    <p className="mt-1 text-xs leading-6 text-muted">{plan.description}</p>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs leading-6 text-muted">
                Prices are in Indian rupees and include placement for the full plan period. Featured
                time is added when Razorpay confirms your payment.
              </p>
            </Panel>

            <Panel>
              <h2 className="font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                How it works
              </h2>
              <ol className="mt-4 space-y-3">
                {STEPS.map((step, index) => (
                  <li key={step.title} className="flex items-start gap-3">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full border border-accent/30 bg-accent/10 text-[11px] font-semibold text-accent">
                      {index + 1}
                    </span>
                    <div>
                      <p className="text-sm font-medium text-foreground/95">{step.title}</p>
                      <p className="mt-0.5 text-xs leading-6 text-muted">{step.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <p className="mt-4 inline-flex items-start gap-2 text-xs leading-6 text-muted">
                <ShieldCheck className="mt-1 size-3.5 shrink-0 text-success" aria-hidden />
                Never pay a Roomi team member directly. All featured plans go through checkout and
                appear under Payments.
              </p>
            </Panel>

            <p className="inline-flex items-center gap-2 text-xs leading-6 text-muted">
              <CheckCircle2 className="size-3.5 shrink-0 text-success" aria-hidden />
              Featured listings still need accurate rent, vacancy and photos to convert views into
              visits.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
