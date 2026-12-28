import { NextResponse } from 'next/server'
import { revalidateTag } from 'next/cache'
import { createHmac, timingSafeEqual } from 'node:crypto'

import { PROMOTION_PLANS } from '@roomi/shared'

import { serverEnv } from '@/lib/env/server'
import { LISTINGS_CACHE_TAG } from '@/lib/listings-filters'
import { createAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

interface RazorpayPaymentEntity {
  id?: string
  order_id?: string
  amount?: number
  status?: string
}

interface RazorpayWebhookBody {
  event?: string
  payload?: {
    payment?: { entity?: RazorpayPaymentEntity }
  }
}

function invalidSignature(expected: string, received: string) {
  const a = Buffer.from(expected, 'utf8')
  const b = Buffer.from(received, 'utf8')
  if (a.length !== b.length) return true
  return !timingSafeEqual(a, b)
}

/**
 * Razorpay webhook. Featured placement is activated only here, after the
 * signature over the raw body verifies with the webhook secret. Nothing in the
 * browser can mark a payment paid or a listing featured.
 */
export async function POST(request: Request) {
  const secret = serverEnv.razorpayWebhookSecret
  if (!secret || !serverEnv.supabaseServiceRoleKey || !serverEnv.supabaseUrl) {
    return NextResponse.json({ error: 'webhook_not_configured' }, { status: 503 })
  }

  const signature = request.headers.get('x-razorpay-signature') ?? ''
  const rawBody = await request.text()
  const expected = createHmac('sha256', secret).update(rawBody).digest('hex')
  if (!signature || invalidSignature(expected, signature)) {
    return NextResponse.json({ error: 'invalid_signature' }, { status: 401 })
  }

  let body: RazorpayWebhookBody
  try {
    body = JSON.parse(rawBody) as RazorpayWebhookBody
  } catch {
    return NextResponse.json({ error: 'invalid_json' }, { status: 400 })
  }

  const payment = body.payload?.payment?.entity
  if (!payment?.order_id) return NextResponse.json({ received: true })

  const admin = createAdminClient()
  const { data: record, error: lookupError } = await admin
    .from('payments')
    .select('id, owner_id, listing_id, plan_type, status, razorpay_payment_id')
    .eq('razorpay_order_id', payment.order_id)
    .maybeSingle<{
      id: string
      owner_id: string
      listing_id: string
      plan_type: 'featured_30' | 'featured_90'
      status: string
      razorpay_payment_id: string | null
    }>()

  if (lookupError) {
    console.error('[payments/webhook] payment lookup failed:', lookupError.code)
    return NextResponse.json({ error: 'lookup_failed' }, { status: 500 })
  }
  if (!record) return NextResponse.json({ received: true })

  if (body.event === 'payment.failed') {
    if (record.status !== 'paid') {
      await admin
        .from('payments')
        .update({ status: 'failed', razorpay_payment_id: payment.id ?? null })
        .eq('id', record.id)
    }
    return NextResponse.json({ received: true })
  }

  if (body.event !== 'payment.captured' && body.event !== 'order.paid') {
    return NextResponse.json({ received: true })
  }

  if (record.status === 'paid' && record.razorpay_payment_id === payment.id) {
    return NextResponse.json({ received: true })
  }

  const plan = PROMOTION_PLANS.find((item) => item.planType === record.plan_type)
  if (!plan) {
    console.error('[payments/webhook] unknown plan on payment record')
    return NextResponse.json({ received: true })
  }

  const expiresAt = new Date(Date.now() + plan.days * 24 * 60 * 60 * 1000).toISOString()

  const { error: paymentError } = await admin
    .from('payments')
    .update({
      status: 'paid',
      razorpay_payment_id: payment.id ?? record.razorpay_payment_id,
      expires_at: expiresAt,
    })
    .eq('id', record.id)

  if (paymentError) {
    console.error('[payments/webhook] payment update failed:', paymentError.code)
    return NextResponse.json({ error: 'update_failed' }, { status: 500 })
  }

  const { error: listingError } = await admin
    .from('listings')
    .update({ is_featured: true, featured_until: expiresAt })
    .eq('id', record.listing_id)
    .eq('owner_id', record.owner_id)

  if (listingError) {
    console.error('[payments/webhook] listing feature update failed:', listingError.code)
  } else {
    // Route Handlers cannot call updateTag; expire immediately so the next
    // browse/home request blocks for fresh featured ordering.
    revalidateTag(LISTINGS_CACHE_TAG, { expire: 0 })
  }

  await admin.from('notifications').insert({
    user_id: record.owner_id,
    type: 'payment_success',
    title: 'Featured placement is live',
    body: `Your ${plan.label.toLowerCase()} payment was received. The listing is featured until ${expiresAt.slice(0, 10)}.`,
    link: '/owner/promote',
  })

  return NextResponse.json({ received: true })
}
