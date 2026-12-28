import 'server-only'

import { cache } from 'react'
import { unstable_cache } from 'next/cache'

import {
  LISTINGS_CACHE_REVALIDATE_SECONDS,
  LISTINGS_CACHE_TAG,
} from '@/lib/listings-filters'
import { getAnonClient } from '@/lib/listings-cache'
import {
  PUBLIC_LISTING_DETAIL_COLUMNS,
  UUID_PATTERN,
  mapListingDetailRow,
  type ListingDetail,
  type RawListingDetailRow,
  type RawListingPhoto,
} from '@/lib/listing-detail'

/**
 * Cached public listing payload. Runs as the anonymous role with no cookies,
 * so viewer-specific data (saved heart, open inquiry, own review, view log)
 * must be loaded separately on every request.
 *
 * Uses the shared `listings` cache tag and 60s revalidate window that browse
 * queries use; listing mutations call `updateTag('listings')` and the
 * Razorpay webhook calls `revalidateTag('listings', { expire: 0 })`.
 */
async function fetchListingDetail(id: string): Promise<ListingDetail | null> {
  if (!UUID_PATTERN.test(id)) return null

  const supabase = getAnonClient()
  const { data: row, error } = await supabase
    .from('listings_with_stats')
    .select(PUBLIC_LISTING_DETAIL_COLUMNS)
    .eq('id', id)
    .eq('status', 'approved')
    .eq('is_demo', false)
    .maybeSingle<RawListingDetailRow>()

  if (error) {
    console.error('[listing] detail load failed:', error.code ?? error.message)
    throw new Error('Could not load this listing.')
  }
  if (!row) return null

  const { data: photos, error: photosError } = await supabase
    .from('listing_photos')
    .select('path, display_order, created_at')
    .eq('listing_id', id)
    .order('display_order', { ascending: true })
    .order('created_at', { ascending: true })
    .limit(24)

  if (photosError) {
    // Photos are optional; fall back to deterministic artwork rather than
    // failing the whole detail page if the gallery query hiccups.
    console.error('[listing] detail photos load failed:', photosError.code ?? photosError.message)
  }

  return mapListingDetailRow(row, (photos ?? []) as RawListingPhoto[])
}

const cachedFetchListingDetail = unstable_cache(
  fetchListingDetail,
  ['listing-detail'],
  {
    tags: [LISTINGS_CACHE_TAG],
    revalidate: LISTINGS_CACHE_REVALIDATE_SECONDS,
  },
)

/** Per-request deduped (metadata + page) cached public listing lookup. */
export const getListingDetail = cache(async (id: string): Promise<ListingDetail | null> => {
  if (!UUID_PATTERN.test(id)) return null
  return cachedFetchListingDetail(id)
})
