import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowUpRight, Clock, CreditCard, ReceiptText } from 'lucide-react'
import { PROMOTION_PLANS } from '@roomi/shared'

import { FeedbackMessage } from '@/components/dashboard/feedback'
import { Pagination } from '@/components/dashboard/pagination'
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
import { formatDate, formatRent } from '@/lib/format'

export const metadata: Metadata = {
  title: 'Payments',
  description: 'Your featured plan payment history, receipts and payment status.',
}

type PaymentStatus = 'created' | 'pending' | 'paid' | 'failed' | 'refunded'

const STATUS_META: Record<PaymentStatus, { label: string; tone: Tone }> = {
  created: { label: 'Order created', tone: 'neutral' },
  pending: { label: 'Pending', tone: 'warning' },
  paid: { label: 'Paid', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  refunded: { label: 'Refunded', tone: 'neutral' },
}

interface PaymentListingRef {
  id: string
  title: string
}

interface PaymentRow {
  id: string
  listing_id: string
  razorpay_order_id: string | null
  razorpay_payment_id: string | null
  amount_paise: number
  status: PaymentStatus
  plan_type: string
  expires_at: string | null
  created_at: string
  listings: PaymentListingRef | PaymentListingRef[] | null
}

function planLabel(planType: string) {
  return PROMOTION_PLANS.find((plan) => plan.planType === planType)?.label ?? 'Featured plan'
}

function formatPaise(amountPaise: number) {
  return formatRent(Math.round(amountPaise / 100))
}

export default async function OwnerPaymentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase, user } = await requireRole('owner', '/owner/payments')
  const page = parsePage(firstValue(params.page))
  const { from, to } = pageRange(page, DASHBOARD_PAGE_SIZE)
  const processing = firstValue(params.processing) === '1'

  const feedback = readFeedback(params, {
    success: {
      'payment-success': 'Payment received. Featured placement is active until it expires.',
    },
    error: {
      'not-found': 'That payment record could not be found for your account.',
    },
  })

  const { data, error, count } = await supabase
    .from('payments')
    .select(
      'id, listing_id, razorpay_order_id, razorpay_payment_id, amount_paise, status, plan_type, expires_at, created_at, listings(id, title)',
      { count: 'exact' },
    )
    .eq('owner_id', user.id)
    .order('created_at', { ascending: false })
    .range(from, to)

  const payments = (data ?? []) as unknown as PaymentRow[]
  const total = count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / DASHBOARD_PAGE_SIZE))

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="Payments"
        title={
          <>
            Featured plans, <em className="italic text-accent">receipted.</em>
          </>
        }
        description="Every featured plan order and payment on your account. Placement switches on only when Razorpay confirms the payment to Roomi."
        actions={
          <Link
            href="/owner/promote"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-xs font-semibold text-accent-foreground transition-colors hover:bg-dawn"
          >
            Promote a listing
          </Link>
        }
      />

      <FeedbackMessage feedback={feedback} />

      {processing ? (
        <FormMessage tone="info">
          Payment submitted. Featured placement switches on automatically once Razorpay confirms
          the payment to Roomi — refresh this page in a moment to see the updated status. If you
          closed checkout without paying, the order stays in your history as “Order created” and no
          money is taken.
        </FormMessage>
      ) : null}

      <FormMessage tone="info">
        Roomi never asks owners to send money to a personal account or UPI ID for featured
        placement. All payments happen through Razorpay checkout started from the Promote page.
      </FormMessage>

      {error ? (
        <SectionError>
          We could not load your payments right now. Refresh the page to try again.
        </SectionError>
      ) : total === 0 ? (
        <EmptyState
          icon={<CreditCard className="size-5" aria-hidden />}
          title="No payments yet"
          description="When you feature a listing, the order and its receipt will show up here with the amount, status and placement expiry."
          action={
            <Link
              href="/owner/promote"
              className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 py-2.5 text-xs font-semibold text-accent-foreground transition-colors hover:bg-dawn"
            >
              See featured plans
            </Link>
          }
        />
      ) : (
        <>
          <ul className="space-y-4">
            {payments.map((payment) => {
              const listing = Array.isArray(payment.listings)
                ? payment.listings[0]
                : payment.listings
              const meta = STATUS_META[payment.status] ?? STATUS_META.created
              return (
                <li key={payment.id}>
                  <Panel as="article">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Pill tone={meta.tone}>{meta.label}</Pill>
                          <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                            {planLabel(payment.plan_type)}
                          </span>
                        </div>
                        <h2 className="mt-3 font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                          {listing ? (
                            <Link
                              href={`/owner/listings/${listing.id}`}
                              className="hover:text-accent-strong"
                            >
                              {listing.title}
                            </Link>
                          ) : (
                            'Listing no longer available'
                          )}
                        </h2>
                        <p className="mt-2 text-xs leading-6 text-muted">
                          Ordered {formatDate(payment.created_at)}
                          {payment.expires_at
                            ? ` · Placement ${payment.status === 'paid' ? 'expires' : 'would expire'} ${formatDate(payment.expires_at)}`
                            : ''}
                        </p>
                        <dl className="mt-3 grid gap-2 text-xs text-muted sm:grid-cols-2">
                          <div>
                            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em]">
                              Razorpay order
                            </dt>
                            <dd className="mt-0.5 break-all font-mono text-[11px] text-foreground/80">
                              {payment.razorpay_order_id || 'Not recorded'}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-[10px] font-semibold uppercase tracking-[0.14em]">
                              Razorpay payment
                            </dt>
                            <dd className="mt-0.5 break-all font-mono text-[11px] text-foreground/80">
                              {payment.razorpay_payment_id || 'Awaiting confirmation'}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      <div className="shrink-0 rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3 lg:min-w-44 lg:text-right">
                        <p className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                          <ReceiptText className="size-3.5" aria-hidden />
                          Amount
                        </p>
                        <p className="mt-1 font-display text-2xl font-medium tracking-[-0.02em]">
                          {formatPaise(payment.amount_paise)}
                        </p>
                        <p className="mt-1 text-[11px] text-muted">
                          {payment.status === 'paid'
                            ? 'Receipt available in your email'
                            : 'Not charged unless paid'}
                        </p>
                      </div>
                    </div>

                    {payment.status === 'created' || payment.status === 'pending' ? (
                      <p className="mt-4 inline-flex items-start gap-2 rounded-2xl border border-warning/25 bg-warning/[0.06] px-4 py-3 text-xs leading-6 text-muted">
                        <Clock className="mt-1 size-3.5 shrink-0 text-warning" aria-hidden />
                        This order has not been confirmed yet. Featured placement is not active
                        until Razorpay sends Roomi a verified payment confirmation.
                      </p>
                    ) : null}
                  </Panel>
                </li>
              )
            })}
          </ul>

          <Pagination
            page={Math.min(page, totalPages)}
            totalPages={totalPages}
            makeHref={(target) =>
              target > 1 ? `/owner/payments?page=${target}` : '/owner/payments'
            }
            ariaLabel="Payments pagination"
          />

          <p className="text-xs leading-6 text-muted">
            Need help with a payment? Contact Roomi support from{' '}
            <Link
              href="/owner/profile"
              className="font-semibold text-accent-strong underline underline-offset-4 hover:text-foreground"
            >
              your owner profile
            </Link>{' '}
            with the Razorpay order ID.
            <ArrowUpRight className="ml-1 inline size-3 align-[-2px]" aria-hidden />
          </p>
        </>
      )}
    </div>
  )
}
