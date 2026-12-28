import { z } from 'zod'
import {
  AMENITY_KEYS,
  GENDERS,
  LISTING_TYPES,
  MAX_PAGE_SIZE,
  MAX_SEARCH_DISTANCE_KM,
  PAGE_SIZE,
  PRICE_LIMITS,
  SORT_VALUES,
} from '../constants/listing'

const booleanQueryParam = z.preprocess((value) => {
  if (value === undefined || value === null || value === '') return undefined
  if (value === 'true' || value === '1') return true
  if (value === 'false' || value === '0') return false
  return value
}, z.boolean().optional())

const amenitiesQueryParam = z.preprocess(
  (value) => {
    if (value === undefined || value === null || value === '') return undefined
    if (Array.isArray(value)) return value
    if (typeof value === 'string') {
      return value
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean)
    }
    return value
  },
  z.array(z.enum(AMENITY_KEYS)).min(1).max(AMENITY_KEYS.length).optional(),
)

/**
 * Parses URLSearchParams for /listings. Search params are strings, so numeric
 * and boolean fields are coerced here and validated against server-side caps.
 */
export const listingFiltersBaseSchema = z.object({
  q: z.string().trim().max(100, 'Search is too long.').optional(),
  type: z.enum(LISTING_TYPES).optional(),
  gender: z.enum(GENDERS).optional(),
  minRent: z.coerce.number().int().min(0).max(PRICE_LIMITS.maxRent).optional(),
  maxRent: z.coerce.number().int().min(0).max(PRICE_LIMITS.maxRent).optional(),
  amenities: amenitiesQueryParam,
  verifiedOnly: booleanQueryParam,
  availableOnly: booleanQueryParam,
  area: z.string().trim().max(80).optional(),
  maxDistanceKm: z.coerce.number().min(1).max(MAX_SEARCH_DISTANCE_KM).optional(),
  sort: z.enum(SORT_VALUES).default('newest'),
  cursor: z.string().trim().max(200).optional(),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(PAGE_SIZE),
})

export const listingFiltersSchema = listingFiltersBaseSchema.refine(
  (filters) =>
    filters.minRent === undefined ||
    filters.maxRent === undefined ||
    filters.minRent <= filters.maxRent,
  {
    message: 'Minimum rent cannot be more than maximum rent.',
    path: ['minRent'],
  },
)

export type ListingFiltersParsed = z.infer<typeof listingFiltersSchema>
