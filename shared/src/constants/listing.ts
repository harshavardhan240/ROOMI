import type {
  AmenityKey,
  Gender,
  ListingSort,
  ListingStatus,
  ListingType,
  OccupancyOption,
  PromotionPlanType,
} from '../types/listing'
import type { EnquirySource, EnquiryStatus, SupportTopic } from '../types/entities'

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

export const LISTING_BED_LIMITS = { min: 1, max: 200 } as const

export const SURROUNDINGS_LIMITS = { maxTags: 8, maxLength: 40 } as const

/** Suggested surroundings tags shown as quick picks in the owner listing form. */
export const SURROUNDINGS_SUGGESTIONS = [
  'Near campus gate',
  'Bus stop',
  'Metro station',
  'Grocery stores',
  'Restaurants',
  'Pharmacy',
  'Hospital',
  'Gym',
  'Laundry',
  'ATM',
] as const

export const ENQUIRY_STATUSES = [
  'new',
  'contacted',
  'visited',
  'filled',
  'not_interested',
] as const satisfies readonly EnquiryStatus[]

export const OWNER_ENQUIRY_STATUSES = [
  'new',
  'contacted',
  'visited',
  'filled',
] as const satisfies readonly EnquiryStatus[]

export const ENQUIRY_SOURCES = [
  'call',
  'whatsapp',
  'message',
] as const satisfies readonly EnquirySource[]

export const ENQUIRY_STATUS_META: Record<
  EnquiryStatus,
  { label: string; tone: 'neutral' | 'warning' | 'success' | 'danger'; description: string }
> = {
  new: {
    label: 'New',
    tone: 'warning',
    description: 'A student just reached out. Get back to them soon.',
  },
  contacted: {
    label: 'Contacted',
    tone: 'neutral',
    description: 'You have spoken to this student.',
  },
  visited: {
    label: 'Visited',
    tone: 'neutral',
    description: 'The student visited the room.',
  },
  filled: {
    label: 'Room filled',
    tone: 'success',
    description: 'This enquiry turned into a move-in.',
  },
  not_interested: {
    label: 'Not interested',
    tone: 'danger',
    description: 'The student is no longer looking at this room.',
  },
}

export const ENQUIRY_SOURCE_LABELS: Record<EnquirySource, string> = {
  call: 'Phone call',
  whatsapp: 'WhatsApp',
  message: 'Roomi message',
}

export const PROMOTION_PLANS = [
  {
    planType: 'featured_30',
    label: 'Featured for 30 days',
    days: 30,
    amountPaise: 49900,
    priceLabel: '₹499',
    description: 'Top placement in Scout results and the student home feed for 30 days.',
  },
  {
    planType: 'featured_90',
    label: 'Featured for 90 days',
    days: 90,
    amountPaise: 119900,
    priceLabel: '₹1,199',
    description: 'A full semester of featured placement, with a lower monthly cost.',
  },
] as const satisfies ReadonlyArray<{
  planType: PromotionPlanType
  label: string
  days: number
  amountPaise: number
  priceLabel: string
  description: string
}>

export const PROMOTION_PLAN_TYPES = [
  'featured_30',
  'featured_90',
] as const satisfies readonly PromotionPlanType[]

export const NOTIFICATION_PREFERENCE_OPTIONS = [
  {
    key: 'matches',
    label: 'New room matches',
    description: 'Alerts when a room matches one of your saved searches.',
  },
  {
    key: 'enquiries',
    label: 'Owner replies',
    description: 'Updates when an owner responds to your enquiry.',
  },
  {
    key: 'updates',
    label: 'Roomi updates',
    description: 'Occasional account and safety notices from Roomi.',
  },
] as const

export const SUPPORT_TOPICS = [
  'listing',
  'verification',
  'payments',
  'other',
] as const satisfies readonly SupportTopic[]

export const SUPPORT_TOPIC_LABELS: Record<SupportTopic, string> = {
  listing: 'Help with a listing',
  verification: 'Request a verification visit',
  payments: 'Billing or payments',
  other: 'Something else',
}
