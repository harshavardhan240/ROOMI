'use client'

import { useActionState, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BadgeIndianRupee, CheckCircle2 } from 'lucide-react'
import { PROMOTION_PLANS } from '@roomi/shared/constants'

import { createPromotionOrderAction } from '@/actions/owner'
import { SubmitButton } from '@/components/dashboard/form-controls'
import { buttonClass } from '@/components/dashboard/ui'
import { inputClass, labelClass } from '@/components/ui/form-field'
import { FormMessage } from '@/components/ui/form-message'
import type { PromotionOrderPayload, PromotionState } from '@/lib/promotion-types'

interface RazorpayInstance {
  open: () => void
}

interface RazorpayConstructor {
  new (options: Record<string, unknown>): RazorpayInstance
}

declare global {
  interface Window {
    Razorpay?: RazorpayConstructor
  }
}

const initialState: PromotionState = { status: 'idle' }

export function PromoteCheckout({
  listings,
  configured,
}: {
  listings: Array<{ id: string; title: string }>
  configured: boolean
}) {
  const router = useRouter()
  const [state, formAction] = useActionState(createPromotionOrderAction, initialState)
  const [planType, setPlanType] = useState<string>(PROMOTION_PLANS[0].planType)
  const [clientError, setClientError] = useState<string | null>(null)
  const [launching, setLaunching] = useState(false)

  useEffect(() => {
    const order = state.order
    if (!order) return
    let cancelled = false

    function openCheckout(order: PromotionOrderPayload) {
      if (cancelled) return
      const Razorpay = window.Razorpay
      if (!Razorpay) {
        setLaunching(false)
        setClientError(
          'Checkout could not load. Please check your connection or try again in a moment.',
        )
        return
      }
      setLaunching(true)
      const checkout = new Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: 'INR',
        name: 'Roomi',
        description: `${order.planLabel} — ${order.listingTitle}`,
        order_id: order.orderId,
        prefill: order.prefill,
        theme: { color: '#e87557' },
        handler: () => {
          router.push('/owner/payments?processing=1')
        },
        modal: {
          ondismiss: () => {
            setLaunching(false)
            router.push('/owner/payments?processing=1')
          },
        },
      })
      checkout.open()
    }

    if (window.Razorpay) {
      openCheckout(order)
    } else {
      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.async = true
      script.onload = () => openCheckout(order)
      script.onerror = () => {
        setLaunching(false)
        setClientError('Checkout could not load. Please try again in a moment.')
      }
      document.body.appendChild(script)
    }

    return () => {
      cancelled = true
    }
  }, [state.order, router])

  if (listings.length === 0) {
    return (
      <FormMessage tone="info">
        Approve a listing first, then come back to feature it here.
      </FormMessage>
    )
  }

  return (
    <form action={formAction} className="space-y-5">
      {!configured ? (
        <FormMessage tone="info">
          Razorpay checkout is not connected on this deployment yet. Featured plans are shown for
          reference; contact Roomi support to arrange placement. No payment can be taken from this
          page.
        </FormMessage>
      ) : null}
      {state.status === 'error' && state.message ? (
        <FormMessage>{state.message}</FormMessage>
      ) : null}
      {clientError ? <FormMessage>{clientError}</FormMessage> : null}
      {state.status === 'success' && launching ? (
        <FormMessage tone="info">Opening secure Razorpay checkout…</FormMessage>
      ) : null}

      <div>
        <label htmlFor="promote-listing" className={labelClass}>
          Listing to feature
        </label>
        <select id="promote-listing" name="listingId" required className={`${inputClass} mt-2`}>
          {listings.map((listing) => (
            <option key={listing.id} value={listing.id}>
              {listing.title}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className={labelClass}>Choose a plan</legend>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {PROMOTION_PLANS.map((plan) => {
            const id = `plan-${plan.planType}`
            return (
              <label
                key={plan.planType}
                htmlFor={id}
                className="flex cursor-pointer flex-col rounded-[1.5rem] border border-foreground/12 bg-background/45 p-5 transition-colors hover:border-foreground/25 has-[:checked]:border-accent/55 has-[:checked]:bg-accent/[0.08]"
              >
                <span className="flex items-start justify-between gap-3">
                  <span className="font-display text-xl font-medium leading-tight">
                    {plan.label}
                  </span>
                  <input
                    id={id}
                    type="radio"
                    name="planType"
                    value={plan.planType}
                    checked={planType === plan.planType}
                    onChange={() => setPlanType(plan.planType)}
                    className="mt-1 size-4 accent-[var(--accent)]"
                  />
                </span>
                <span className="mt-3 font-display text-3xl font-medium tracking-[-0.03em] text-accent-strong">
                  {plan.priceLabel}
                </span>
                <span className="mt-2 text-xs leading-5 text-muted">{plan.description}</span>
                <span className="mt-3 text-[11px] text-muted">
                  Featured placement is activated only after Razorpay confirms your payment.
                </span>
              </label>
            )
          })}
        </div>
      </fieldset>

      {configured ? (
        <SubmitButton pendingLabel="Starting secure checkout…">
          <BadgeIndianRupee className="size-3.5" aria-hidden />
          Continue to secure checkout
        </SubmitButton>
      ) : (
        <button type="button" disabled className={buttonClass('primary', 'opacity-50')}>
          <BadgeIndianRupee className="size-3.5" aria-hidden />
          Checkout unavailable
        </button>
      )}

      {state.status === 'success' && !launching && !clientError ? (
        <p className="inline-flex items-center gap-1.5 text-xs text-muted">
          <CheckCircle2 className="size-3.5 text-success" aria-hidden />
          Order created. Complete payment in the Razorpay window.
        </p>
      ) : null}
    </form>
  )
}
