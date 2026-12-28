import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Saved-state lookup kept outside the cached public search loader so the
 * shared cache never contains per-user data.
 */
export async function loadSavedListingIds(
  supabase: SupabaseClient,
  userId: string,
  listingIds: readonly string[],
): Promise<string[]> {
  const unique = Array.from(new Set(listingIds)).filter(Boolean)
  if (unique.length === 0) return []

  const { data, error } = await supabase
    .from('saved_listings')
    .select('listing_id')
    .eq('user_id', userId)
    .in('listing_id', unique)

  if (error) {
    console.error('[listings] saved lookup failed:', error.code)
    return []
  }

  return ((data ?? []) as Array<{ listing_id: string }>).map((row) => row.listing_id)
}
