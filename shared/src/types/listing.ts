import type { ISODateString, UUID } from './common'

export type ListingType = 'PG' | 'Room' | 'Flat'
export type Gender = 'Boys' | 'Girls' | 'Mixed'
export type ListingStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'hidden'

export type AmenityKey =
  'wifi' | 'food' | 'ac' | 'laundry' | 'parking' | 'hot_water' | 'cctv' | 'power_backup'

export type OccupancyOption = 'Single' | 'Double' | 'Triple' | 'Quad'

export type PromotionPlanType = 'featured_30' | 'featured_90'

export type ListingSort = 'newest' | 'price_asc' | 'price_desc' | 'distance' | 'rating' | 'featured'

/**
 * Mirrors a row in `listings`. Amenities are boolean columns so list queries can
 * filter on them without joining another table.
 */
export interface Listing {
  id: UUID
  owner_id: UUID
  college_id: UUID
  title: string
  description: string
  type: ListingType
  gender: Gender
  address: string
  area: string
  maps_link: string | null
  latitude: number
  longitude: number
  distance_km: number | null
  monthly_rent: number
  deposit: number
  occupancy: OccupancyOption[]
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
  vacant_beds: number
  filled_via_platform: boolean
  surroundings: string[]
  status: ListingStatus
  rejection_reason: string | null
  is_available: boolean
  is_verified: boolean
  is_featured: boolean
  featured_until: ISODateString | null
  view_count: number
  is_demo: boolean
  created_at: ISODateString
  updated_at: ISODateString
}

/** Shape returned by the `listings_with_stats` database view. */
export interface ListingWithStats extends Listing {
  first_photo_path: string | null
  average_rating: number | null
  review_count: number
}

export interface ListingCard {
  id: UUID
  title: string
  type: ListingType
  gender: Gender
  area: string
  distanceKm: number | null
  monthlyRent: number
  deposit: number
  firstPhotoPath: string | null
  averageRating: number | null
  reviewCount: number
  isVerified: boolean
  isFeatured: boolean
  isAvailable: boolean
  amenities: AmenityKey[]
}

export interface ListingFilters {
  q?: string
  type?: ListingType
  gender?: Gender
  minRent?: number
  maxRent?: number
  amenities?: AmenityKey[]
  verifiedOnly?: boolean
  availableOnly?: boolean
  area?: string
  maxDistanceKm?: number
  sort?: ListingSort
  cursor?: string
  limit?: number
}
