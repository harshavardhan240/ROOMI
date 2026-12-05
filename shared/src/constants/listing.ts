import type {
  AmenityKey,
  Gender,
  ListingSort,
  ListingStatus,
  ListingType,
  OccupancyOption,
} from '../types/listing'

export const LISTING_TYPES = ['PG', 'Room', 'Flat'] as const satisfies readonly ListingType[]

export const LISTING_TYPE_LABELS: Record<ListingType, string> = {
  PG: 'PG',
  Room: 'Room',
  Flat: 'Flat',
}

export const GENDERS = ['Boys', 'Girls', 'Mixed'] as const satisfies readonly Gender[]

export const GENDER_LABELS: Record<Gender, string> = {
  Boys: 'Boys',
  Girls: 'Girls',
  Mixed: 'Mixed',
}

export const LISTING_STATUSES = [
  'draft',
  'pending',
  'approved',
  'rejected',
  'hidden',
] as const satisfies readonly ListingStatus[]

export const OCCUPANCY_OPTIONS = [
  'Single',
  'Double',
  'Triple',
  'Quad',
] as const satisfies readonly OccupancyOption[]

export const AMENITY_KEYS = [
  'wifi',
  'food',
  'ac',
  'laundry',
  'parking',
  'hot_water',
  'cctv',
  'power_backup',
] as const satisfies readonly AmenityKey[]

export const AMENITIES: ReadonlyArray<{ key: AmenityKey; label: string }> = [
  { key: 'wifi', label: 'Wi-Fi' },
  { key: 'food', label: 'Food included' },
  { key: 'ac', label: 'Air conditioning' },
  { key: 'laundry', label: 'Laundry' },
  { key: 'parking', label: 'Parking' },
  { key: 'hot_water', label: 'Hot water' },
  { key: 'cctv', label: 'CCTV' },
  { key: 'power_backup', label: 'Power backup' },
]

export const SORT_VALUES = [
  'newest',
  'price_asc',
  'price_desc',
  'distance',
  'rating',
  'featured',
] as const satisfies readonly ListingSort[]

export const SORT_OPTIONS: ReadonlyArray<{ value: ListingSort; label: string }> = [
  { value: 'featured', label: 'Recommended' },
  { value: 'newest', label: 'Newest first' },
  { value: 'price_asc', label: 'Rent: low to high' },
  { value: 'price_desc', label: 'Rent: high to low' },
  { value: 'distance', label: 'Closest to campus' },
  { value: 'rating', label: 'Top rated' },
]

export const PAGE_SIZE = 12
export const MAX_PAGE_SIZE = 24

export const PRICE_LIMITS = {
  minRent: 500,
  maxRent: 300000,
  rentStep: 500,
  minDeposit: 0,
  maxDeposit: 2000000,
  depositStep: 1000,
} as const

export const MAX_SEARCH_DISTANCE_KM = 25

export const LISTING_PHOTO_LIMITS = {
  maxFiles: 8,
  maxBytes: 5 * 1024 * 1024,
  allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
  maxWidthPx: 1600,
} as const

export const MAX_MESSAGE_LENGTH = 2000
export const MESSAGE_RATE_LIMIT_PER_MINUTE = 20
