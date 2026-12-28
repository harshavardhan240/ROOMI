'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import {
  OPEN_INQUIRY_STATUSES,
  inquirySchema,
  inquiryStatusUpdateSchema,
  isInquiryStatus,
  nextInquiryStatus,
  type InquiryStatus,
} from '@roomi/shared'

import { fieldErrorsFrom } from '@/lib/action-state'
import { safeNextPath } from '@/lib/auth/redirect'
import { requireRole } from '@/lib/auth/session'
import { notifyOwnerOfNewInquiry } from '@/lib/inquiry-notifications'
import {
  INQUIRY_DUPLICATE_MESSAGE,
  INQUIRY_NOT_FOUND_MESSAGE,
  INQUIRY_OWN_LISTING_MESSAGE,
  INQUIRY_SEND_ERROR_MESSAGE,
  INQUIRY_SUCCESS_MESSAGE,
  INQUIRY_UNAVAILABLE_MESSAGE,
  type SubmitInquiryState,
} from '@/lib/inquiry'
import { LISTINGS_CACHE_TAG } from '@/lib/listings-filters'

const uuidSchema = z.string().uuid()

function redirectWith(returnTo: string, key: 'notice' | 'error', code: string): never {
  const separator = returnTo.includes('?') ? '&' : '?'
  redirect(`${returnTo}${separator}${key}=${encodeURIComponent(code)}`)
}

interface InquiryListingRow {
  id: string
  title: string
  area: string
  owner_id: string
  status: string
  is_demo: boolean
  is_available: boolean
  vacant_beds: number
}

/**
 * Student sends an async inquiry from the listing detail page.
 *
 * Auth, schema validation, owner/availability checks and the duplicate-open
 * guard are all repeated here even though the CTA hides the form in those
 * cases; RLS on `public.inquiries` backs up the same rules at the database.
 */
export async function submitInquiryAction(
  _previous: SubmitInquiryState,
  formData: FormData,
): Promise<SubmitInquiryState> {
  const rawListingId = String(formData.get('listingId') ?? '')
  const rawMessage = String(formData.get('message') ?? '')
  const nextPath = uuidSchema.safeParse(rawListingId).success
    ? `/listings/${rawListingId}`
    : '/listings'

  const { supabase, user, profile } = await requireRole('student', nextPath)

  const parsed = inquirySchema.safeParse({
    listingId: rawListingId,
    message: rawMessage,
  })
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please fix the highlighted fields.',
      fieldErrors: fieldErrorsFrom(parsed.error),
    }
  }

  const { data: listing, error: listingError } = await supabase
    .from('listings')
    .select('id, title, area, owner_id, status, is_demo, is_available, vacant_beds')
    .eq('id', parsed.data.listingId)
    .maybeSingle<InquiryListingRow>()

  if (listingError) {
    console.error('[inquiry] listing lookup failed:', listingError.code ?? listingError.message)
    return { status: 'error', message: INQUIRY_SEND_ERROR_MESSAGE }
  }
  if (!listing) {
    return { status: 'error', message: INQUIRY_NOT_FOUND_MESSAGE }
  }
  if (listing.owner_id === user.id) {
    return { status: 'error', message: INQUIRY_OWN_LISTING_MESSAGE }
  }
  if (
    listing.status !== 'approved' ||
    listing.is_demo ||
    !listing.is_available ||
    Number(listing.vacant_beds) <= 0
  ) {
    return { status: 'error', message: INQUIRY_UNAVAILABLE_MESSAGE }
  }

  const { data: existing, error: existingError } = await supabase
    .from('inquiries')
    .select('id')
    .eq('listing_id', listing.id)
    .eq('tenant_id', user.id)
    .in('status', [...OPEN_INQUIRY_STATUSES])
    .limit(1)
    .maybeSingle<{ id: string }>()

  if (existingError) {
    console.error('[inquiry] duplicate check failed:', existingError.code)
  }
  if (existing) {
    return { status: 'error', message: INQUIRY_DUPLICATE_MESSAGE }
  }

  const { data: inserted, error: insertError } = await supabase
    .from('inquiries')
    .insert({
      listing_id: listing.id,
      tenant_id: user.id,
      message: parsed.data.message,
    })
    .select('id, status, message, created_at')
    .single<{ id: string; status: InquiryStatus; message: string; created_at: string }>()

  if (insertError || !inserted) {
    console.error('[inquiry] insert failed:', insertError?.code)
    const code = insertError?.code
    const message =
      code === '23505'
        ? INQUIRY_DUPLICATE_MESSAGE
        : code === '42501'
          ? INQUIRY_UNAVAILABLE_MESSAGE
          : code === '23514' || code === '22023'
            ? 'Please check your message and try again.'
            : INQUIRY_SEND_ERROR_MESSAGE
    return { status: 'error', message }
  }

  await notifyOwnerOfNewInquiry({
    ownerId: listing.owner_id,
    listingId: listing.id,
    listingTitle: listing.title,
    listingArea: listing.area,
    studentName: profile.full_name,
  })

  revalidatePath('/', 'layout')
  updateTag(LISTINGS_CACHE_TAG)

  return {
    status: 'success',
    message: INQUIRY_SUCCESS_MESSAGE,
    submittedAt: Date.now(),
    inquiry: {
      id: inserted.id,
      status: inserted.status,
      message: inserted.message,
      createdAt: inserted.created_at,
    },
  }
}

interface InquiryOwnerRow {
  id: string
  status: string
  listing_id: string
  listings: { owner_id: string } | { owner_id: string }[] | null
}

/**
 * Owner advances an inquiry one step: new -> contacted -> closed. RLS limits
 * updates to the listing owner and column grants restrict writes to `status`.
 */
export async function updateInquiryStatusAction(formData: FormData) {
  const { supabase, user } = await requireRole('owner', '/owner/inquiries')
  const returnTo = safeNextPath(formData.get('returnTo'), '/owner/inquiries')
  const parsed = inquiryStatusUpdateSchema.safeParse({
    inquiryId: String(formData.get('inquiryId') ?? ''),
    status: String(formData.get('status') ?? ''),
  })

  if (!parsed.success) redirectWith(returnTo, 'error', 'invalid-status')

  const { data: current, error: readError } = await supabase
    .from('inquiries')
    .select('id, status, listing_id, listings(owner_id)')
    .eq('id', parsed.data.inquiryId)
    .maybeSingle<InquiryOwnerRow>()

  const listing = current
    ? Array.isArray(current.listings)
      ? current.listings[0]
      : current.listings
    : null

  if (readError || !current || listing?.owner_id !== user.id) {
    if (readError) {
      console.error('[owner] inquiry lookup failed:', readError.code ?? readError.message)
    }
    redirectWith(returnTo, 'error', 'not-found')
  }

  if (!isInquiryStatus(current.status)) {
    redirectWith(returnTo, 'error', 'invalid-status')
  }
  const nextStatus = nextInquiryStatus(current.status)
  if (!nextStatus || parsed.data.status !== nextStatus) {
    redirectWith(returnTo, 'error', 'invalid-status')
  }

  const { data, error } = await supabase
    .from('inquiries')
    .update({ status: nextStatus })
    .eq('id', parsed.data.inquiryId)
    .select('id')
    .maybeSingle<{ id: string }>()

  if (error) {
    console.error('[owner] inquiry status update failed:', error.code ?? error.message)
    redirectWith(returnTo, 'error', 'update')
  }
  if (!data) redirectWith(returnTo, 'error', 'not-found')

  revalidatePath('/', 'layout')
  updateTag(LISTINGS_CACHE_TAG)
  redirectWith(returnTo, 'notice', 'inquiry-updated')
}
