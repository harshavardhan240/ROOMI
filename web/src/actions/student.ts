'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import {
  listingReportSchema,
  reviewEditSchema,
  reviewSchema,
  savedSearchSchema,
  savedSearchToggleSchema,
  type AmenityKey,
} from '@roomi/shared'

import { databaseErrorMessage, fieldErrorsFrom, type ActionState } from '@/lib/action-state'
import { safeNextPath } from '@/lib/auth/redirect'
import { requireRole } from '@/lib/auth/session'
import { LISTINGS_CACHE_TAG } from '@/lib/listings-filters'

const uuidSchema = z.string().uuid()

function returnToFrom(formData: FormData, fallback: string) {
  return safeNextPath(formData.get('returnTo'), fallback)
}

function redirectWithCode(returnTo: string, key: 'notice' | 'error', code: string): never {
  const separator = returnTo.includes('?') ? '&' : '?'
  redirect(`${returnTo}${separator}${key}=${encodeURIComponent(code)}`)
}

export async function saveListingAction(formData: FormData) {
  const { supabase, user } = await requireRole('student', '/student')
  const listingId = uuidSchema.safeParse(String(formData.get('listingId') ?? ''))
  const returnTo = returnToFrom(formData, '/student')
  if (!listingId.success) redirectWithCode(returnTo, 'error', 'invalid')

  const { error } = await supabase
    .from('saved_listings')
    .upsert(
      { user_id: user.id, listing_id: listingId.data },
      { onConflict: 'user_id,listing_id', ignoreDuplicates: true },
    )

  if (error) {
    console.error('[student] save listing failed:', error.code)
    const code = error.code === '42501' ? 'unavailable' : 'save'
    redirectWithCode(returnTo, 'error', code)
  }

  revalidatePath('/', 'layout')
  redirectWithCode(returnTo, 'notice', 'saved')
}

export async function unsaveListingAction(formData: FormData) {
  const { supabase, user } = await requireRole('student', '/student')
  const listingId = uuidSchema.safeParse(String(formData.get('listingId') ?? ''))
  const returnTo = returnToFrom(formData, '/student/saved')
  if (!listingId.success) redirectWithCode(returnTo, 'error', 'invalid')

  const { error } = await supabase
    .from('saved_listings')
    .delete()
    .eq('user_id', user.id)
    .eq('listing_id', listingId.data)

  if (error) {
    console.error('[student] unsave listing failed:', error.code)
    redirectWithCode(returnTo, 'error', 'remove')
  }

  revalidatePath('/', 'layout')
  redirectWithCode(returnTo, 'notice', 'removed')
}

export interface ToggleSavedListingResult {
  ok: boolean
  saved?: boolean
  message?: string
}

/**
 * Typed server action used by the listing-card heart. Returning a result lets
 * the browse grid update saved state for items loaded across cursor pages
 * without a full navigation.
 */
export async function toggleSavedListingAction(
  listingId: string,
  nextSaved: boolean,
): Promise<ToggleSavedListingResult> {
  const { supabase, user } = await requireRole('student', '/listings')
  const parsed = z
    .object({ listingId: uuidSchema, saved: z.boolean() })
    .safeParse({ listingId, saved: nextSaved })

  if (!parsed.success) {
    return { ok: false, message: 'That room could not be saved. Please try again.' }
  }

  if (parsed.data.saved) {
    const { error } = await supabase
      .from('saved_listings')
      .upsert(
        { user_id: user.id, listing_id: parsed.data.listingId },
        { onConflict: 'user_id,listing_id', ignoreDuplicates: true },
      )

    if (error) {
      console.error('[student] save listing failed:', error.code)
      return {
        ok: false,
        message:
          error.code === '42501'
            ? 'This room is no longer available to save.'
            : 'We could not save this room. Please try again.',
      }
    }
  } else {
    const { error } = await supabase
      .from('saved_listings')
      .delete()
      .eq('user_id', user.id)
      .eq('listing_id', parsed.data.listingId)

    if (error) {
      console.error('[student] unsave listing failed:', error.code)
      return { ok: false, message: 'We could not remove this room. Please try again.' }
    }
  }

  revalidatePath('/', 'layout')
  return { ok: true, saved: parsed.data.saved }
}

export async function clearRecentlyViewedAction() {
  const { supabase, user } = await requireRole('student', '/student/recently-viewed')

  const { error } = await supabase
    .from('listing_events')
    .delete()
    .eq('user_id', user.id)
    .eq('event_type', 'view')

  if (error) {
    console.error('[student] clear recently viewed failed:', error.code)
    redirect('/student/recently-viewed?error=clear')
  }

  revalidatePath('/', 'layout')
  redirect('/student/recently-viewed?notice=cleared')
}

export async function markEnquiryNotInterestedAction(formData: FormData) {
  const { supabase, user } = await requireRole('student', '/student/enquiries')
  const enquiryId = uuidSchema.safeParse(String(formData.get('enquiryId') ?? ''))
  const returnTo = returnToFrom(formData, '/student/enquiries')
  if (!enquiryId.success) redirectWithCode(returnTo, 'error', 'invalid')

  const { data, error } = await supabase
    .from('enquiries')
    .update({ status: 'not_interested' })
    .eq('id', enquiryId.data)
    .eq('student_id', user.id)
    .neq('status', 'filled')
    .select('id')
    .maybeSingle()

  if (error) {
    console.error('[student] enquiry update failed:', error.code)
    redirectWithCode(returnTo, 'error', 'update')
  }
  if (!data) redirectWithCode(returnTo, 'error', 'not-found')

  revalidatePath('/', 'layout')
  redirectWithCode(returnTo, 'notice', 'updated')
}

/** Create or update a saved search alert. Used with useActionState. */
export async function saveAlertAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, user } = await requireRole('student', '/student/alerts')

  const amenities = Array.from(new Set(formData.getAll('amenities').map(String))) as AmenityKey[]
  const raw = {
    name: String(formData.get('name') ?? ''),
    area: String(formData.get('area') ?? ''),
    minRent: String(formData.get('minRent') ?? ''),
    maxRent: String(formData.get('maxRent') ?? ''),
    gender: String(formData.get('gender') ?? ''),
    amenities: amenities.filter((value) => typeof value === 'string'),
  }

  const parsed = savedSearchSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please fix the highlighted fields.',
      fieldErrors: fieldErrorsFrom(parsed.error),
    }
  }

  const searchIdRaw = formData.get('searchId')
  const searchId = searchIdRaw ? uuidSchema.safeParse(String(searchIdRaw)) : null
  if (searchIdRaw && !searchId?.success) {
    return { status: 'error', message: 'That alert could not be found.' }
  }

  const row = {
    name: parsed.data.name,
    area: parsed.data.area || null,
    min_rent: parsed.data.minRent ?? null,
    max_rent: parsed.data.maxRent ?? null,
    gender: parsed.data.gender ?? null,
    amenities: parsed.data.amenities,
  }

  if (searchId?.success) {
    const { data, error } = await supabase
      .from('saved_searches')
      .update(row)
      .eq('id', searchId.data)
      .eq('user_id', user.id)
      .select('id')
      .maybeSingle()
    if (error) {
      console.error('[student] alert update failed:', error.code)
      return {
        status: 'error',
        message: databaseErrorMessage(error, 'We could not save this alert.'),
      }
    }
    if (!data) return { status: 'error', message: 'That alert could not be found.' }
  } else {
    const { error } = await supabase
      .from('saved_searches')
      .insert({ ...row, user_id: user.id, is_active: true })
    if (error) {
      console.error('[student] alert create failed:', error.code)
      return {
        status: 'error',
        message: databaseErrorMessage(error, 'We could not save this alert.'),
      }
    }
  }

  revalidatePath('/', 'layout')
  return {
    status: 'success',
    message: searchId?.success
      ? 'Alert updated.'
      : 'Alert saved. We will tell you when a room matches.',
    submittedAt: Date.now(),
  }
}

export async function toggleAlertAction(formData: FormData) {
  const { supabase, user } = await requireRole('student', '/student/alerts')
  const parsed = savedSearchToggleSchema.safeParse({
    searchId: String(formData.get('searchId') ?? ''),
    active: String(formData.get('active') ?? ''),
  })
  const returnTo = returnToFrom(formData, '/student/alerts')
  if (!parsed.success) redirectWithCode(returnTo, 'error', 'invalid')

  const { error } = await supabase
    .from('saved_searches')
    .update({ is_active: parsed.data.active === 'true' })
    .eq('id', parsed.data.searchId)
    .eq('user_id', user.id)

  if (error) {
    console.error('[student] alert toggle failed:', error.code)
    redirectWithCode(returnTo, 'error', 'update')
  }

  revalidatePath('/', 'layout')
  redirectWithCode(returnTo, 'notice', parsed.data.active === 'true' ? 'enabled' : 'paused')
}

export async function deleteAlertAction(formData: FormData) {
  const { supabase, user } = await requireRole('student', '/student/alerts')
  const searchId = uuidSchema.safeParse(String(formData.get('searchId') ?? ''))
  const returnTo = returnToFrom(formData, '/student/alerts')
  if (!searchId.success) redirectWithCode(returnTo, 'error', 'invalid')

  const { error } = await supabase
    .from('saved_searches')
    .delete()
    .eq('id', searchId.data)
    .eq('user_id', user.id)

  if (error) {
    console.error('[student] alert delete failed:', error.code)
    redirectWithCode(returnTo, 'error', 'delete')
  }

  revalidatePath('/', 'layout')
  redirectWithCode(returnTo, 'notice', 'deleted')
}

export async function createReviewAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, user } = await requireRole('student', '/student/reviews')
  const parsed = reviewSchema.safeParse({
    listingId: String(formData.get('listingId') ?? ''),
    rating: String(formData.get('rating') ?? ''),
    comment: String(formData.get('comment') ?? ''),
  })
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please fix the highlighted fields.',
      fieldErrors: fieldErrorsFrom(parsed.error),
    }
  }

  const { error } = await supabase.from('reviews').insert({
    listing_id: parsed.data.listingId,
    reviewer_id: user.id,
    rating: parsed.data.rating,
    comment: parsed.data.comment,
  })

  if (error) {
    console.error('[student] review create failed:', error.code)
    const message =
      error.code === '42501'
        ? 'You can review a room only after you have contacted the owner or lived there.'
        : error.code === '23505'
          ? 'You have already reviewed this room.'
          : 'We could not save your review. Please try again.'
    return { status: 'error', message }
  }

  revalidatePath('/', 'layout')
  updateTag(LISTINGS_CACHE_TAG)
  return {
    status: 'success',
    message: 'Review published. Thanks for helping other students.',
    submittedAt: Date.now(),
  }
}

export async function updateReviewAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, user } = await requireRole('student', '/student/reviews')
  const parsed = reviewEditSchema.safeParse({
    reviewId: String(formData.get('reviewId') ?? ''),
    rating: String(formData.get('rating') ?? ''),
    comment: String(formData.get('comment') ?? ''),
  })
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please fix the highlighted fields.',
      fieldErrors: fieldErrorsFrom(parsed.error),
    }
  }

  const { data, error } = await supabase
    .from('reviews')
    .update({ rating: parsed.data.rating, comment: parsed.data.comment })
    .eq('id', parsed.data.reviewId)
    .eq('reviewer_id', user.id)
    .select('id')
    .maybeSingle()

  if (error) {
    console.error('[student] review update failed:', error.code)
    return { status: 'error', message: 'We could not update your review. Please try again.' }
  }
  if (!data) return { status: 'error', message: 'That review could not be found.' }

  revalidatePath('/', 'layout')
  updateTag(LISTINGS_CACHE_TAG)
  return { status: 'success', message: 'Review updated.', submittedAt: Date.now() }
}

export async function deleteReviewAction(formData: FormData) {
  const { supabase, user } = await requireRole('student', '/student/reviews')
  const reviewId = uuidSchema.safeParse(String(formData.get('reviewId') ?? ''))
  const returnTo = returnToFrom(formData, '/student/reviews')
  if (!reviewId.success) redirectWithCode(returnTo, 'error', 'invalid')

  const { error } = await supabase
    .from('reviews')
    .delete()
    .eq('id', reviewId.data)
    .eq('reviewer_id', user.id)

  if (error) {
    console.error('[student] review delete failed:', error.code)
    redirectWithCode(returnTo, 'error', 'delete')
  }

  revalidatePath('/', 'layout')
  updateTag(LISTINGS_CACHE_TAG)
  redirectWithCode(returnTo, 'notice', 'deleted')
}

export async function reportListingAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, user } = await requireRole('student', '/student/safety')
  const parsed = listingReportSchema.safeParse({
    listingId: String(formData.get('listingId') ?? ''),
    reason: String(formData.get('reason') ?? ''),
    description: String(formData.get('description') ?? ''),
  })
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please choose a listing and reason.',
      fieldErrors: fieldErrorsFrom(parsed.error),
    }
  }

  const { error } = await supabase.from('reports').insert({
    listing_id: parsed.data.listingId,
    reported_by: user.id,
    reason: parsed.data.reason,
    description: parsed.data.description || null,
  })

  if (error) {
    console.error('[student] report create failed:', error.code)
    const message =
      error.code === '23505'
        ? 'You already reported this listing. Roomi will look into it.'
        : error.code === '42501'
          ? 'This listing is no longer available to report.'
          : 'We could not send your report. Please try again.'
    return { status: 'error', message }
  }

  return {
    status: 'success',
    message: 'Thanks. Roomi reviews every report before taking action.',
    submittedAt: Date.now(),
  }
}

export async function logListingViewAction(listingId: string) {
  const { supabase, profile } = await requireRole('student', '/student')
  if (profile.role !== 'student') return
  const parsed = uuidSchema.safeParse(listingId)
  if (!parsed.success) return

  const { error } = await supabase.rpc('log_listing_view', { p_listing_id: parsed.data })
  if (error) {
    console.error('[student] view log failed:', error.code)
  }
}
