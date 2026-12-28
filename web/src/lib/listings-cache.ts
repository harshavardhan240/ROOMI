import 'server-only'

import { unstable_cache } from 'next/cache'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { hasSupabaseEnv, publicEnv } from '@/lib/env'
import {
  LISTINGS_CACHE_REVALIDATE_SECONDS,
  LISTINGS_CACHE_TAG,
  type BrowseResult,
  type ListingFiltersState,
} from '@/lib/listings-filters'
import {
  InvalidListingCursorError,
  decodeListingCursor,
  mapListingsRpcResult,
} from '@/lib/listings-query'

let anonClient: SupabaseClient | null = null

/**
 * Cookie-free public client used inside `unstable_cache`. It only ever calls
 * the anonymous `search_listings` RPC, so user sessions never enter cached
 * responses and RLS still runs as the anonymous role.
 */
export function getAnonClient(): SupabaseClient {
  if (!hasSupabaseEnv) {
    throw new Error(
      'Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to web/.env.local.',
    )
  }

  if (!anonClient) {
    anonClient = createClient(publicEnv.supabaseUrl, publicEnv.supabaseAnonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    })
  }

  return anonClient
}

async function fetchListingsPage(filtersKey: string, cursorToken: string): Promise<BrowseResult> {
  const filters = JSON.parse(filtersKey) as ListingFiltersState
  const cursor = cursorToken ? decodeListingCursor(cursorToken, filters.sort) : null
  if (cursorToken && !cursor) throw new InvalidListingCursorError()

  const { data, error } = await getAnonClient().rpc('search_listings', {
    p_q: filters.q.trim() || null,
    p_type: filters.type,
    p_gender: filters.gender,
    p_min_rent: filters.minRent,
    p_max_rent: filters.maxRent,
    p_amenities: filters.amenities.length > 0 ? filters.amenities : null,
    p_verified_only: filters.verifiedOnly,
    p_available_only: filters.availableOnly,
    p_area: filters.area.trim() || null,
    p_max_distance_km: filters.maxDistanceKm,
    p_sort: filters.sort,
    p_cursor: cursor,
    p_limit: filters.limit,
  })

  if (error) {
    console.error('[listings] search_listings RPC failed:', error.code ?? error.message)
    throw new Error('Could not load listings.')
  }

  return mapListingsRpcResult(data, filters.sort)
}

const cachedFetchListingsPage = unstable_cache(fetchListingsPage, ['listings-search'], {
  tags: [LISTINGS_CACHE_TAG],
  revalidate: LISTINGS_CACHE_REVALIDATE_SECONDS,
})

/**
 * Cached browse query for both pages and `/api/listings`. Every filter
 * combination shares the 60s revalidate window and the `listings` tag that
 * mutations invalidate.
 */
export async function getListingPage(
  filters: ListingFiltersState,
  cursorToken: string | null = null,
): Promise<BrowseResult> {
  if (cursorToken && !decodeListingCursor(cursorToken, filters.sort)) {
    throw new InvalidListingCursorError()
  }
  return cachedFetchListingsPage(JSON.stringify(filters), cursorToken ?? '')
}
