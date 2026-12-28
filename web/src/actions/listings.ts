'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { LISTING_PHOTO_LIMITS, listingDraftSchema, markListingFilledSchema } from '@roomi/shared'

import { fieldErrorsFrom, type ActionState } from '@/lib/action-state'
import { requireRole } from '@/lib/auth/session'
import { safeNextPath } from '@/lib/auth/redirect'
import { LISTINGS_CACHE_TAG } from '@/lib/listings-filters'

const listingSavePayloadSchema = listingDraftSchema.extend({
  listingId: z.string().uuid().optional(),
  photos: z.array(z.string().trim().min(3).max(500)).max(LISTING_PHOTO_LIMITS.maxFiles).default([]),
})

const listingIdSchema = z.string().uuid()

function parseJsonPayload(formData: FormData): unknown {
  const raw = formData.get('payload')
  if (typeof raw !== 'string' || !raw.trim()) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function errorRedirect(returnTo: string, code: string): never {
  const safeReturn = safeNextPath(returnTo, '/owner/listings')
  const separator = safeReturn.includes('?') ? '&' : '?'
  redirect(`${safeReturn}${separator}error=${encodeURIComponent(code)}`)
}

function successRedirect(
  returnTo: string,
  code: string,
  key: 'notice' | 'success' = 'notice',
): never {
  const safeReturn = safeNextPath(returnTo, '/owner/listings')
  const separator = safeReturn.includes('?') ? '&' : '?'
  redirect(`${safeReturn}${separator}${key}=${encodeURIComponent(code)}`)
}

/**
 * Saves an owner listing as a draft or submits it for review. The server
 * always re-validates the shared Zod schema and checks every photo path sits
 * inside the signed-in owner's own storage folder.
 */
export async function saveListingAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, user } = await requireRole('owner', '/owner/listings')

  const intent = formData.get('intent') === 'draft' ? 'draft' : 'pending'
  const parsedPayload = listingSavePayloadSchema.safeParse(parseJsonPayload(formData))

  if (!parsedPayload.success) {
    return {
      status: 'error',
      message: 'Please fix the highlighted fields.',
      fieldErrors: fieldErrorsFrom(parsedPayload.error),
    }
  }

  const data = parsedPayload.data

  const { data: college, error: collegeError } = await supabase
    .from('colleges')
    .select('id')
    .eq('id', data.collegeId)
    .eq('is_active', true)
    .maybeSingle()

  if (collegeError) {
    console.error('[listings] college lookup failed:', collegeError.code)
    return { status: 'error', message: 'We could not check the college. Please try again.' }
  }
  if (!college) {
    return {
      status: 'error',
      fieldErrors: { collegeId: 'Choose an active college from the list.' },
    }
  }

  const prefix = `${user.id}/`
  const photos: string[] = []
  for (const rawPath of data.photos) {
    const path = rawPath.trim()
    if (
      !path.startsWith(prefix) ||
      path.includes('..') ||
      path.includes('\\') ||
      path.includes('//') ||
      !/^[A-Za-z0-9._/-]+$/.test(path)
    ) {
      return {
        status: 'error',
        message: 'One of the photos could not be verified. Remove it and upload it again.',
        fieldErrors: { photos: 'Upload the photos again from this form.' },
      }
    }
    if (!photos.includes(path)) photos.push(path)
  }

  const surroundings = Array.from(new Set(data.surroundings.map((tag) => tag.trim())))
  const amenities = data.amenities

  const baseRow = {
    college_id: data.collegeId,
    title: data.title,
    description: data.description,
    type: data.type,
    gender: data.gender,
    address: data.address,
    area: data.area,
    maps_link: data.mapsLink?.trim() || null,
    latitude: data.latitude,
    longitude: data.longitude,
    monthly_rent: data.monthlyRent,
    deposit: data.deposit,
    occupancy: data.occupancy,
    wifi: amenities.wifi,
    food: amenities.food,
    ac: amenities.ac,
    laundry: amenities.laundry,
    parking: amenities.parking,
    hot_water: amenities.hot_water,
    cctv: amenities.cctv,
    power_backup: amenities.power_backup,
    house_rules: data.houseRules?.trim() || null,
    total_beds: data.totalBeds,
    surroundings,
  }

  const isUpdate = Boolean(data.listingId)
  let listingId = data.listingId

  if (isUpdate) {
    const { data: existing, error: existingError } = await supabase
      .from('listings')
      .select('id, status, vacant_beds')
      .eq('id', data.listingId)
      .eq('owner_id', user.id)
      .maybeSingle<{ id: string; status: string; vacant_beds: number }>()

    if (existingError) {
      console.error('[listings] owner listing lookup failed:', existingError.code)
      return { status: 'error', message: 'We could not open this listing. Please try again.' }
    }
    if (!existing) {
      return {
        status: 'error',
        message: 'This listing does not exist or you cannot edit it.',
      }
    }
    if (existing.status === 'hidden') {
      return {
        status: 'error',
        message: 'Roomi hid this listing. Contact support if you think this is a mistake.',
      }
    }

    const updateRow = {
      ...baseRow,
      status: intent,
      vacant_beds: Math.min(existing.vacant_beds, data.totalBeds),
      ...(existing.status === 'rejected' && intent === 'pending' ? { rejection_reason: null } : {}),
    }

    const { error: updateError } = await supabase
      .from('listings')
      .update(updateRow)
      .eq('id', data.listingId)
      .eq('owner_id', user.id)

    if (updateError) {
      console.error('[listings] update failed:', updateError.code)
      return {
        status: 'error',
        message:
          updateError.code === '42501'
            ? 'You do not have permission to change that listing.'
            : 'We could not save this listing. Please try again.',
      }
    }
  } else {
    const { data: created, error: insertError } = await supabase
      .from('listings')
      .insert({
        ...baseRow,
        owner_id: user.id,
        status: intent,
        vacant_beds: data.totalBeds,
      })
      .select('id')
      .single<{ id: string }>()

    if (insertError || !created) {
      console.error('[listings] insert failed:', insertError?.code)
      return { status: 'error', message: 'We could not create this listing. Please try again.' }
    }
    listingId = created.id
  }

  if (!listingId) {
    return { status: 'error', message: 'We could not create this listing. Please try again.' }
  }

  const { data: existingPhotoRows, error: photosReadError } = await supabase
    .from('listing_photos')
    .select('id, path')
    .eq('listing_id', listingId)

  if (photosReadError) {
    console.error('[listings] photo read failed:', photosReadError.code)
    if (!isUpdate) {
      await supabase.from('listings').delete().eq('id', listingId).eq('owner_id', user.id)
    }
    return {
      status: 'error',
      message: 'We could not save the photos. Please try again.',
    }
  }

  const currentRows = (existingPhotoRows ?? []) as Array<{ id: string; path: string }>
  const desiredSet = new Set(photos)
  const removed = currentRows.filter((row) => !desiredSet.has(row.path))

  if (photos.length > 0) {
    const rows = photos.map((path, index) => ({
      listing_id: listingId,
      path,
      display_order: index,
    }))
    const { error: upsertError } = await supabase
      .from('listing_photos')
      .upsert(rows, { onConflict: 'listing_id,path' })

    if (upsertError) {
      console.error('[listings] photo save failed:', upsertError.code)
      if (!isUpdate) {
        await supabase.from('listings').delete().eq('id', listingId).eq('owner_id', user.id)
      }
      return {
        status: 'error',
        message: isUpdate
          ? 'Your listing was saved, but the photos could not be updated. Open the listing to try again.'
          : 'We could not attach the photos. Please try again.',
      }
    }
  }

  // Keep ordering in sync for photos that already existed.
  for (let index = 0; index < photos.length; index += 1) {
    const existingRow = currentRows.find((row) => row.path === photos[index])
    if (!existingRow) continue
    await supabase.from('listing_photos').update({ display_order: index }).eq('id', existingRow.id)
  }

  if (removed.length > 0) {
    const { error: deleteError } = await supabase
      .from('listing_photos')
      .delete()
      .in(
        'id',
        removed.map((row) => row.id),
      )
    if (deleteError) {
      console.error('[listings] photo cleanup failed:', deleteError.code)
    } else {
      const { error: storageError } = await supabase.storage
        .from('listing-photos')
        .remove(removed.map((row) => row.path))
      if (storageError) {
        console.error('[listings] storage cleanup skipped:', storageError.name)
      }
    }
  }

  revalidatePath('/', 'layout')
  updateTag(LISTINGS_CACHE_TAG)

  if (isUpdate) {
    redirect(`/owner/listings/${listingId}?updated=1`)
  }
  redirect(intent === 'draft' ? '/owner/listings?draft=1' : '/owner/listings?submitted=1')
}

export async function deleteListingAction(formData: FormData) {
  const { supabase, user } = await requireRole('owner', '/owner/listings')
  const returnTo = safeNextPath(formData.get('returnTo'), '/owner/listings')
  const parsedId = listingIdSchema.safeParse(String(formData.get('listingId') ?? ''))
  if (!parsedId.success) errorRedirect(returnTo, 'invalid')

  const { data: listing, error: readError } = await supabase
    .from('listings')
    .select('id, status, listing_photos(path)')
    .eq('id', parsedId.data)
    .eq('owner_id', user.id)
    .maybeSingle<{
      id: string
      status: string
      listing_photos: Array<{ path: string }>
    }>()

  if (readError) {
    console.error('[listings] delete lookup failed:', readError.code)
    errorRedirect(returnTo, 'delete')
  }
  if (!listing) errorRedirect(returnTo, 'not-found')
  if (listing.status === 'hidden' || listing.status === 'approved') {
    errorRedirect(returnTo, 'delete-status')
  }

  const paths = (listing.listing_photos ?? []).map((photo) => photo.path).filter(Boolean)

  const { error: deleteError } = await supabase
    .from('listings')
    .delete()
    .eq('id', parsedId.data)
    .eq('owner_id', user.id)

  if (deleteError) {
    console.error('[listings] delete failed:', deleteError.code)
    errorRedirect(returnTo, 'delete')
  }

  if (paths.length > 0) {
    const { error: storageError } = await supabase.storage.from('listing-photos').remove(paths)
    if (storageError) console.error('[listings] storage delete skipped:', storageError.name)
  }

  revalidatePath('/', 'layout')
  updateTag(LISTINGS_CACHE_TAG)
  redirect('/owner/listings?notice=deleted')
}

export async function duplicateListingAction(formData: FormData) {
  const { supabase, user } = await requireRole('owner', '/owner/listings')
  const parsedId = listingIdSchema.safeParse(String(formData.get('listingId') ?? ''))
  if (!parsedId.success) errorRedirect('/owner/listings', 'invalid')

  const { data: listing, error } = await supabase
    .from('listings')
    .select(
      'id, college_id, title, description, type, gender, address, area, maps_link, latitude, longitude, monthly_rent, deposit, occupancy, wifi, food, ac, laundry, parking, hot_water, cctv, power_backup, house_rules, total_beds, surroundings, listing_photos(path, display_order)',
    )
    .eq('id', parsedId.data)
    .eq('owner_id', user.id)
    .maybeSingle<{
      id: string
      college_id: string
      title: string
      description: string
      type: 'PG' | 'Room' | 'Flat'
      gender: 'Boys' | 'Girls' | 'Mixed'
      address: string
      area: string
      maps_link: string | null
      latitude: number
      longitude: number
      monthly_rent: number
      deposit: number
      occupancy: string[]
      wifi: boolean
      food: boolean
      ac: boolean
      laundry: boolean
      parking: boolean
      hot_water: boolean
      cctv: boolean
      power_backup: boolean
      house_rules: string | null
      total_beds: number
      surroundings: string[]
      listing_photos: Array<{ path: string; display_order: number | null }>
    }>()

  if (error || !listing) {
    console.error('[listings] duplicate lookup failed:', error?.code)
    errorRedirect('/owner/listings', error ? 'duplicate' : 'not-found')
  }

  const title = `${listing.title} (copy)`.slice(0, 140)
  const { data: created, error: insertError } = await supabase
    .from('listings')
    .insert({
      owner_id: user.id,
      college_id: listing.college_id,
      title,
      description: listing.description,
      type: listing.type,
      gender: listing.gender,
      address: listing.address,
      area: listing.area,
      maps_link: listing.maps_link,
      latitude: listing.latitude,
      longitude: listing.longitude,
      monthly_rent: listing.monthly_rent,
      deposit: listing.deposit,
      occupancy: listing.occupancy,
      wifi: listing.wifi,
      food: listing.food,
      ac: listing.ac,
      laundry: listing.laundry,
      parking: listing.parking,
      hot_water: listing.hot_water,
      cctv: listing.cctv,
      power_backup: listing.power_backup,
      house_rules: listing.house_rules,
      total_beds: listing.total_beds,
      vacant_beds: listing.total_beds,
      surroundings: listing.surroundings ?? [],
      status: 'draft',
    })
    .select('id')
    .single<{ id: string }>()

  if (insertError || !created) {
    console.error('[listings] duplicate insert failed:', insertError?.code)
    errorRedirect('/owner/listings', 'duplicate')
  }

  const photos = [...(listing.listing_photos ?? [])]
    .sort((first, second) => (first.display_order ?? 0) - (second.display_order ?? 0))
    .filter((photo) => photo.path)

  if (photos.length > 0) {
    const { error: photoError } = await supabase.from('listing_photos').insert(
      photos.map((photo, index) => ({
        listing_id: created.id,
        path: photo.path,
        display_order: index,
      })),
    )
    if (photoError) {
      console.error('[listings] duplicate photos skipped:', photoError.code)
    }
  }

  revalidatePath('/', 'layout')
  updateTag(LISTINGS_CACHE_TAG)
  redirect(`/owner/listings/${created.id}?duplicated=1`)
}

export async function toggleListingAvailabilityAction(formData: FormData) {
  const { supabase, user } = await requireRole('owner', '/owner/listings')
  const returnTo = safeNextPath(formData.get('returnTo'), '/owner/listings')
  const parsed = z
    .object({
      listingId: z.string().uuid(),
      available: z.enum(['true', 'false']),
    })
    .safeParse({
      listingId: String(formData.get('listingId') ?? ''),
      available: String(formData.get('available') ?? ''),
    })

  if (!parsed.success) errorRedirect(returnTo, 'invalid')

  const available = parsed.data.available === 'true'
  const { data: updated, error } = await supabase
    .from('listings')
    .update(available ? { is_available: true } : { is_available: false })
    .eq('id', parsed.data.listingId)
    .eq('owner_id', user.id)
    .select('id')
    .maybeSingle()

  if (error) {
    console.error('[listings] availability update failed:', error.code)
    errorRedirect(returnTo, 'update')
  }
  if (!updated) errorRedirect(returnTo, 'not-found')

  revalidatePath('/', 'layout')
  updateTag(LISTINGS_CACHE_TAG)
  successRedirect(returnTo, 'availability')
}

export async function updateVacantBedsAction(formData: FormData) {
  const { supabase, user } = await requireRole('owner', '/owner/listings')
  const returnTo = safeNextPath(formData.get('returnTo'), '/owner/listings')
  const parsed = z
    .object({
      listingId: z.string().uuid(),
      vacantBeds: z.coerce.number().int().min(0).max(200),
    })
    .safeParse({
      listingId: String(formData.get('listingId') ?? ''),
      vacantBeds: String(formData.get('vacantBeds') ?? ''),
    })

  if (!parsed.success) errorRedirect(returnTo, 'invalid-capacity')

  const { data: listing, error: readError } = await supabase
    .from('listings')
    .select('id, total_beds')
    .eq('id', parsed.data.listingId)
    .eq('owner_id', user.id)
    .maybeSingle<{ id: string; total_beds: number }>()

  if (readError) {
    console.error('[listings] vacancy lookup failed:', readError.code)
    errorRedirect(returnTo, 'update')
  }
  if (!listing) errorRedirect(returnTo, 'not-found')
  if (parsed.data.vacantBeds > listing.total_beds) errorRedirect(returnTo, 'invalid-capacity')

  const vacant = parsed.data.vacantBeds
  const { error } = await supabase
    .from('listings')
    .update({ vacant_beds: vacant, is_available: vacant > 0 })
    .eq('id', parsed.data.listingId)
    .eq('owner_id', user.id)

  if (error) {
    console.error('[listings] vacancy update failed:', error.code)
    errorRedirect(returnTo, 'update')
  }

  revalidatePath('/', 'layout')
  updateTag(LISTINGS_CACHE_TAG)
  successRedirect(returnTo, 'vacancy')
}

export async function markListingFilledAction(formData: FormData) {
  const { supabase, user } = await requireRole('owner', '/owner/listings')
  const returnTo = safeNextPath(formData.get('returnTo'), '/owner/listings')
  const parsed = markListingFilledSchema.safeParse({
    listingId: String(formData.get('listingId') ?? ''),
    foundThrough: String(formData.get('foundThrough') ?? 'false'),
  })

  if (!parsed.success) errorRedirect(returnTo, 'invalid')

  const { data, error } = await supabase
    .from('listings')
    .update({
      vacant_beds: 0,
      is_available: false,
      filled_via_platform: parsed.data.foundThrough === 'true',
    })
    .eq('id', parsed.data.listingId)
    .eq('owner_id', user.id)
    .select('id')
    .maybeSingle()

  if (error) {
    console.error('[listings] mark filled failed:', error.code)
    errorRedirect(returnTo, 'update')
  }
  if (!data) errorRedirect(returnTo, 'not-found')

  revalidatePath('/', 'layout')
  updateTag(LISTINGS_CACHE_TAG)
  successRedirect(returnTo, 'filled')
}
