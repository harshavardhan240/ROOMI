import {
  AMENITIES,
  AMENITY_KEYS,
  MAX_PAGE_SIZE,
  PAGE_SIZE,
  type AmenityKey,
  type Gender,
  type ListingSort,
  type ListingType,
} from '@roomi/shared'

import { formatRent } from '@/lib/format'

export const LISTINGS_CACHE_TAG = 'listings'
export const LISTINGS_CACHE_REVALIDATE_SECONDS = 60

/** Public card data returned by the search RPC and `/api/listings`. */
export interface BrowseListing {
  id: string
  title: string
  area: string
  address: string | null
  type: ListingType
  gender: Gender
  monthlyRent: number
  deposit: number
  distanceKm: number | null
  rating: number | null
  reviewCount: number
  isVerified: boolean
  isFeatured: boolean
  amenities: AmenityKey[]
  photoPath: string | null
  isAvailable: boolean
  vacantBeds: number
  totalBeds: number
  createdAt: string
}

export interface BrowseResult {
  items: BrowseListing[]
  nextCursor: string | null
}

/** Normalized `/listings` filter state shared by the server loader and client. */
export interface ListingFiltersState {
  q: string
  type: ListingType | null
  gender: Gender | null
  minRent: number | null
  maxRent: number | null
  amenities: AmenityKey[]
  verifiedOnly: boolean
  availableOnly: boolean
  area: string
  maxDistanceKm: number | null
  sort: ListingSort
  limit: number
}

export const DEFAULT_LISTING_FILTERS: ListingFiltersState = {
  q: '',
  type: null,
  gender: null,
  minRent: null,
  maxRent: null,
  amenities: [],
  verifiedOnly: false,
  availableOnly: true,
  area: '',
  maxDistanceKm: null,
  sort: 'newest',
  limit: PAGE_SIZE,
}

export const AMENITY_LABELS = Object.fromEntries(
  AMENITIES.map((amenity) => [amenity.key, amenity.label]),
) as Record<AmenityKey, string>

export function sortAmenities(amenities: readonly AmenityKey[]): AmenityKey[] {
  return AMENITY_KEYS.filter((key) => amenities.includes(key))
}

/**
 * Canonical query string for filters. Defaults are omitted so shared URLs stay
 * short, amenity order is stable and cursor tokens never appear in shareable
 * URLs unless explicitly requested.
 */
export function buildListingSearchParams(
  filters: ListingFiltersState,
  options: { cursor?: string | null } = {},
): URLSearchParams {
  const params = new URLSearchParams()
  const q = filters.q.trim()
  const area = filters.area.trim()

  if (q) params.set('q', q)
  if (area) params.set('area', area)
  if (filters.type) params.set('type', filters.type)
  if (filters.gender) params.set('gender', filters.gender)
  if (filters.minRent !== null) params.set('minRent', String(filters.minRent))
  if (filters.maxRent !== null) params.set('maxRent', String(filters.maxRent))
  if (filters.maxDistanceKm !== null) params.set('maxDistanceKm', String(filters.maxDistanceKm))

  const amenities = sortAmenities(filters.amenities)
  if (amenities.length > 0) params.set('amenities', amenities.join(','))

  if (filters.verifiedOnly) params.set('verifiedOnly', 'true')
  if (!filters.availableOnly) params.set('availableOnly', 'false')
  if (filters.sort !== 'newest') params.set('sort', filters.sort)

  const limit = Math.min(Math.max(Math.trunc(filters.limit), 1), MAX_PAGE_SIZE)
  if (limit !== PAGE_SIZE) params.set('limit', String(limit))

  if (options.cursor) params.set('cursor', options.cursor)
  return params
}

export function listingFiltersKey(filters: ListingFiltersState): string {
  return buildListingSearchParams(filters).toString()
}

export function listingFiltersHref(
  filters: ListingFiltersState,
  options: { cursor?: string | null } = {},
): string {
  const query = buildListingSearchParams(filters, options).toString()
  return query ? `/listings?${query}` : '/listings'
}

export function filterStateFromDefaults(
  overrides: Partial<ListingFiltersState> = {},
): ListingFiltersState {
  return {
    ...DEFAULT_LISTING_FILTERS,
    ...overrides,
    q: (overrides.q ?? DEFAULT_LISTING_FILTERS.q).trim(),
    area: (overrides.area ?? DEFAULT_LISTING_FILTERS.area).trim(),
    amenities: sortAmenities(overrides.amenities ?? DEFAULT_LISTING_FILTERS.amenities),
  }
}

export function hasActiveListingFilters(filters: ListingFiltersState): boolean {
  return (
    filters.q.trim().length > 0 ||
    filters.area.trim().length > 0 ||
    filters.type !== null ||
    filters.gender !== null ||
    filters.minRent !== null ||
    filters.maxRent !== null ||
    filters.maxDistanceKm !== null ||
    filters.amenities.length > 0 ||
    filters.verifiedOnly ||
    !filters.availableOnly
  )
}

export interface ListingFilterChip {
  id: string
  label: string
}

export function listingFilterChips(filters: ListingFiltersState): ListingFilterChip[] {
  const chips: ListingFilterChip[] = []
  const q = filters.q.trim()
  const area = filters.area.trim()

  if (q) chips.push({ id: 'q', label: `Search: “${q}”` })
  if (area) chips.push({ id: 'area', label: `Area: ${area}` })
  if (filters.type) chips.push({ id: 'type', label: `Type: ${filters.type}` })
  if (filters.gender) chips.push({ id: 'gender', label: `Gender: ${filters.gender}` })
  if (filters.minRent !== null) {
    chips.push({ id: 'minRent', label: `From ${formatRent(filters.minRent)}` })
  }
  if (filters.maxRent !== null) {
    chips.push({ id: 'maxRent', label: `Up to ${formatRent(filters.maxRent)}` })
  }
  if (filters.maxDistanceKm !== null) {
    chips.push({ id: 'maxDistanceKm', label: `Within ${filters.maxDistanceKm} km` })
  }
  for (const amenity of sortAmenities(filters.amenities)) {
    chips.push({ id: `amenity:${amenity}`, label: AMENITY_LABELS[amenity] })
  }
  if (filters.verifiedOnly) chips.push({ id: 'verifiedOnly', label: 'Verified only' })
  if (!filters.availableOnly) {
    chips.push({ id: 'availableOnly', label: 'Includes unavailable' })
  }
  return chips
}

export function removeListingFilterChip(
  filters: ListingFiltersState,
  chipId: string,
): ListingFiltersState {
  if (chipId === 'q') return { ...filters, q: '' }
  if (chipId === 'area') return { ...filters, area: '' }
  if (chipId === 'type') return { ...filters, type: null }
  if (chipId === 'gender') return { ...filters, gender: null }
  if (chipId === 'minRent') return { ...filters, minRent: null }
  if (chipId === 'maxRent') return { ...filters, maxRent: null }
  if (chipId === 'maxDistanceKm') return { ...filters, maxDistanceKm: null }
  if (chipId === 'verifiedOnly') return { ...filters, verifiedOnly: false }
  if (chipId === 'availableOnly') return { ...filters, availableOnly: true }
  if (chipId.startsWith('amenity:')) {
    const key = chipId.slice('amenity:'.length) as AmenityKey
    return { ...filters, amenities: filters.amenities.filter((item) => item !== key) }
  }
  return filters
}
