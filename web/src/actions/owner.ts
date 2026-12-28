'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import {
  OWNER_ENQUIRY_STATUSES,
  PROMOTION_PLANS,
  PROMOTION_PLAN_TYPES,
  enquiryStatusUpdateSchema,
  reviewReplySchema,
  reviewReportSchema,
  supportRequestSchema,
  verificationRequestSchema,
} from '@roomi/shared'

import { databaseErrorMessage, fieldErrorsFrom, type ActionState } from '@/lib/action-state'
import type { PromotionState } from '@/lib/promotion-types'
import { safeNextPath } from '@/lib/auth/redirect'
import { requireRole } from '@/lib/auth/session'
import { serverEnv } from '@/lib/env/server'
import { LISTINGS_CACHE_TAG } from '@/lib/listings-filters'

const uuidSchema = z.string().uuid()

function redirectWith(returnTo: string, key: 'notice' | 'error', code: string): never {
  const separator = returnTo.includes('?') ? '&' : '?'
  redirect(`${returnTo}${separator}${key}=${encodeURIComponent(code)}`)
}

export async function updateEnquiryStatusAction(formData: FormData) {
  const { supabase } = await requireRole('owner', '/owner/enquiries')
  const returnTo = safeNextPath(formData.get('returnTo'), '/owner/enquiries')
  const parsed = enquiryStatusUpdateSchema.safeParse({
    enquiryId: String(formData.get('enquiryId') ?? ''),
    status: String(formData.get('status') ?? ''),
  })

  if (!parsed.success || !OWNER_ENQUIRY_STATUSES.includes(parsed.data.status as never)) {
    redirectWith(returnTo, 'error', 'invalid-status')
  }

  const { data, error } = await supabase
    .from('enquiries')
    .update({ status: parsed.data.status })
    .eq('id', parsed.data.enquiryId)
    .select('id')
    .maybeSingle()

  if (error) {
    console.error('[owner] enquiry status update failed:', error.code)
    redirectWith(returnTo, 'error', 'update')
  }
  if (!data) redirectWith(returnTo, 'error', 'not-found')

  revalidatePath('/', 'layout')
  redirectWith(returnTo, 'notice', 'enquiry-updated')
}

export async function replyToReviewAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, user } = await requireRole('owner', '/owner/reviews')
  const parsed = reviewReplySchema.safeParse({
    reviewId: String(formData.get('reviewId') ?? ''),
    reply: String(formData.get('reply') ?? ''),
  })
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please fix the highlighted fields.',
      fieldErrors: fieldErrorsFrom(parsed.error),
    }
  }

  const { data: review, error: readError } = await supabase
    .from('reviews')
    .select('id, listing_id, listings(owner_id)')
    .eq('id', parsed.data.reviewId)
    .maybeSingle<{ id: string; listing_id: string; listings: { owner_id: string } | null }>()

  if (readError || !review || review.listings?.owner_id !== user.id) {
    return { status: 'error', message: 'That review could not be found for your listings.' }
  }

  const { error } = await supabase
    .from('reviews')
    .update({ owner_reply: parsed.data.reply })
    .eq('id', parsed.data.reviewId)
    .eq('listing_id', review.listing_id)

  if (error) {
    console.error('[owner] review reply failed:', error.code)
    return { status: 'error', message: 'We could not save your reply. Please try again.' }
  }

  revalidatePath('/', 'layout')
  updateTag(LISTINGS_CACHE_TAG)
  return { status: 'success', message: 'Reply published.', submittedAt: Date.now() }
}

export async function reportReviewAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, user } = await requireRole('owner', '/owner/reviews')
  const parsed = reviewReportSchema.safeParse({
    reviewId: String(formData.get('reviewId') ?? ''),
    reason: String(formData.get('reason') ?? ''),
    description: String(formData.get('description') ?? ''),
  })
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Choose a reason for reporting this review.',
      fieldErrors: fieldErrorsFrom(parsed.error),
    }
  }

  const { data: review, error: readError } = await supabase
    .from('reviews')
    .select('id, listing_id, listings(owner_id)')
    .eq('id', parsed.data.reviewId)
    .maybeSingle<{ id: string; listing_id: string; listings: { owner_id: string } | null }>()

  if (readError || !review || review.listings?.owner_id !== user.id) {
    return { status: 'error', message: 'That review could not be found for your listings.' }
  }

  const { error } = await supabase.from('reports').insert({
    listing_id: review.listing_id,
    review_id: parsed.data.reviewId,
    reported_by: user.id,
    reason: parsed.data.reason,
    description: parsed.data.description || null,
  })

  if (error) {
    console.error('[owner] review report failed:', error.code)
    const message =
      error.code === '23505'
        ? 'You already reported this review. Roomi will look into it.'
        : 'We could not send the report. Please try again.'
    return { status: 'error', message }
  }

  return {
    status: 'success',
    message: 'Report sent. Roomi reviews flagged reviews before acting.',
    submittedAt: Date.now(),
  }
}

export async function requestVerificationAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase } = await requireRole('owner', '/owner/profile')
  const parsed = verificationRequestSchema.safeParse({
    message: String(formData.get('message') ?? ''),
  })
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please fix the highlighted fields.',
      fieldErrors: fieldErrorsFrom(parsed.error),
    }
  }

  const { error } = await supabase.rpc('request_owner_verification', {
    p_message: parsed.data.message ?? null,
  })

  if (error) {
    console.error('[owner] verification request failed:', error.code)
    const message =
      error.code === '42501'
        ? 'Only owner accounts can request verification.'
        : error.code === '22023' && /already verified/i.test(error.message ?? '')
          ? 'Your account is already verified.'
          : 'We could not send the verification request. Please try again.'
    return { status: 'error', message }
  }

  revalidatePath('/', 'layout')
  return {
    status: 'success',
    message: 'Verification visit requested. Roomi will contact you to schedule it.',
    submittedAt: Date.now(),
  }
}

export async function createSupportRequestAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, user } = await requireRole('owner', '/owner/profile')
  const parsed = supportRequestSchema.safeParse({
    topic: String(formData.get('topic') ?? ''),
    listingId: String(formData.get('listingId') ?? ''),
    message: String(formData.get('message') ?? ''),
  })
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please fix the highlighted fields.',
      fieldErrors: fieldErrorsFrom(parsed.error),
    }
  }

  const { error } = await supabase.from('support_requests').insert({
    user_id: user.id,
    topic: parsed.data.topic,
    listing_id: parsed.data.listingId ?? null,
    message: parsed.data.message,
  })

  if (error) {
    console.error('[owner] support request failed:', error.code)
    return {
      status: 'error',
      message: databaseErrorMessage(error, 'We could not send your message. Please try again.'),
    }
  }

  revalidatePath('/', 'layout')
  return {
    status: 'success',
    message: 'Message sent. The Roomi team will reply by email.',
    submittedAt: Date.now(),
  }
}

export async function createPromotionOrderAction(
  _previous: PromotionState,
  formData: FormData,
): Promise<PromotionState> {
  const { supabase, user, profile } = await requireRole('owner', '/owner/promote')
  const parsed = z
    .object({
      listingId: uuidSchema,
      planType: z.enum(PROMOTION_PLAN_TYPES),
    })
    .safeParse({
      listingId: String(formData.get('listingId') ?? ''),
      planType: String(formData.get('planType') ?? ''),
    })

  if (!parsed.success) {
    return { status: 'error', message: 'Choose a listing and a featured plan.' }
  }

  const plan = PROMOTION_PLANS.find((item) => item.planType === parsed.data.planType)
  if (!plan) return { status: 'error', message: 'That plan is not available.' }

  const { data: listing, error: listingError } = await supabase
    .from('listings')
    .select('id, title, status')
    .eq('id', parsed.data.listingId)
    .eq('owner_id', user.id)
    .maybeSingle<{ id: string; title: string; status: string }>()

  if (listingError || !listing) {
    return { status: 'error', message: 'That listing could not be found for your account.' }
  }
  if (listing.status !== 'approved') {
    return { status: 'error', message: 'Only approved listings can be featured.' }
  }

  if (!serverEnv.razorpayKeyId || !serverEnv.razorpayKeySecret) {
    return {
      status: 'error',
      message:
        'Online payments are not configured on this server yet. Contact Roomi support to arrange a featured plan.',
    }
  }

  const { hasSupabaseAdminEnv } = await import('@/lib/env/server')
  if (!hasSupabaseAdminEnv) {
    return {
      status: 'error',
      message: 'Payments are temporarily unavailable. Please try again later.',
    }
  }

  try {
    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${serverEnv.razorpayKeyId}:${serverEnv.razorpayKeySecret}`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: plan.amountPaise,
        currency: 'INR',
        receipt: `roomi_${parsed.data.listingId.slice(0, 8)}_${Date.now()}`,
        notes: {
          listing_id: parsed.data.listingId,
          owner_id: user.id,
          plan_type: plan.planType,
        },
      }),
    })

    if (!response.ok) {
      console.error('[payments] Razorpay order failed:', response.status)
      return {
        status: 'error',
        message: 'The payment provider could not start checkout. Please try again.',
      }
    }

    const order = (await response.json()) as { id: string }
    const { createAdminClient } = await import('@/lib/supabase/admin')
    const { error: insertError } = await createAdminClient().from('payments').insert({
      owner_id: user.id,
      listing_id: parsed.data.listingId,
      razorpay_order_id: order.id,
      amount_paise: plan.amountPaise,
      status: 'created',
      plan_type: plan.planType,
    })

    if (insertError) {
      console.error('[payments] order record failed:', insertError.code)
      return {
        status: 'error',
        message: 'We could not record the payment order. Please try again.',
      }
    }

    return {
      status: 'success',
      order: {
        keyId: serverEnv.razorpayKeyId,
        orderId: order.id,
        amountPaise: plan.amountPaise,
        planLabel: plan.label,
        description: plan.description,
        listingTitle: listing.title,
        prefill: { name: profile.full_name, email: user.email ?? '' },
      },
    }
  } catch (error) {
    console.error('[payments] order request threw:', error)
    return {
      status: 'error',
      message: 'The payment provider could not be reached. Please try again.',
    }
  }
}
