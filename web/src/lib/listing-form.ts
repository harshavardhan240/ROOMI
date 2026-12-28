import {
  AMENITY_KEYS,
  listingDraftSchema,
  type AmenityKey,
  type Gender,
  type ListingType,
  type OccupancyOption,
} from '@roomi/shared'

import { listingPhotoUrl } from '@/lib/listings'

export const LISTING_FORM_STEPS = [
  { id: 'basics', label: 'Basics' },
  { id: 'location', label: 'Location pin' },
  { id: 'pricing', label: 'Rent & deposit' },
  { id: 'amenities', label: 'Amenities' },
  { id: 'rules', label: 'House rules' },
  { id: 'photos', label: 'Photos' },
  { id: 'surroundings', label: 'Surroundings' },
  { id: 'review', label: 'Review & submit' },
] as const

export type ListingFormStepId = (typeof LISTING_FORM_STEPS)[number]['id']

export const LISTING_FORM_STEP_FIELDS: Record<ListingFormStepId, readonly string[]> = {
  basics: ['collegeId', 'title', 'description', 'type', 'gender'],
  location: ['address', 'area', 'mapsLink', 'latitude', 'longitude'],
  pricing: ['monthlyRent', 'deposit', 'occupancy', 'totalBeds'],
  amenities: [],
  rules: ['houseRules'],
  photos: [],
  surroundings: ['surroundings'],
  review: [],
}

export interface ListingPhotoItem {
  path: string
  url: string
  name?: string
}

export interface ListingFormValues {
  collegeId: string
  title: string
  description: string
  type: ListingType
  gender: Gender
  address: string
  area: string
  mapsLink: string
  latitude: string
  longitude: string
  monthlyRent: string
  deposit: string
  occupancy: OccupancyOption[]
  totalBeds: string
  amenities: Record<AmenityKey, boolean>
  houseRules: string
  surroundings: string[]
  photos: ListingPhotoItem[]
}

export interface ListingRecordForForm {
  college_id: string
  title: string
  description: string
  type: string
  gender: string
  address: string
  area: string
  maps_link: string | null
  latitude: number
  longitude: number
  monthly_rent: number
  deposit: number
  occupancy: string[]
  total_beds?: number
  wifi: boolean
  food: boolean
  ac: boolean
  laundry: boolean
  parking: boolean
  hot_water: boolean
  cctv: boolean
  power_backup: boolean
  house_rules: string | null
  surroundings?: string[]
  listing_photos?: Array<{ path: string; display_order: number | null; created_at?: string }>
}

export function emptyAmenities(): Record<AmenityKey, boolean> {
  return Object.fromEntries(AMENITY_KEYS.map((key) => [key, false])) as Record<
    AmenityKey,
    boolean
  >
}

export function emptyListingFormValues(): ListingFormValues {
  return {
    collegeId: '',
    title: '',
    description: '',
    type: 'PG',
    gender: 'Mixed',
    address: '',
    area: '',
    mapsLink: '',
    latitude: '',
    longitude: '',
    monthlyRent: '',
    deposit: '',
    occupancy: [],
    totalBeds: '1',
    amenities: emptyAmenities(),
    houseRules: '',
    surroundings: [],
    photos: [],
  }
}

export function listingRecordToFormValues(record: ListingRecordForForm): ListingFormValues {
  const photos = [...(record.listing_photos ?? [])]
    .sort((first, second) => {
      const order = (first.display_order ?? 0) - (second.display_order ?? 0)
      if (order !== 0) return order
      return (first.created_at ?? '').localeCompare(second.created_at ?? '')
    })
    .map((photo) => ({
      path: photo.path,
      url: listingPhotoUrl(photo.path) ?? '',
    }))

  return {
    collegeId: record.college_id,
    title: record.title,
    description: record.description,
    type: (record.type as ListingType) || 'PG',
    gender: (record.gender as Gender) || 'Mixed',
    address: record.address,
    area: record.area,
    mapsLink: record.maps_link ?? '',
    latitude: String(record.latitude),
    longitude: String(record.longitude),
    monthlyRent: String(record.monthly_rent),
    deposit: String(record.deposit),
    occupancy: record.occupancy as OccupancyOption[],
    totalBeds: String(record.total_beds ?? 1),
    amenities: {
      wifi: record.wifi,
      food: record.food,
      ac: record.ac,
      laundry: record.laundry,
      parking: record.parking,
      hot_water: record.hot_water,
      cctv: record.cctv,
      power_backup: record.power_backup,
    },
    houseRules: record.house_rules ?? '',
    surroundings: record.surroundings ?? [],
    photos,
  }
}

/** Raw payload shape that `listingDraftSchema` coerces and validates. */
export function formValuesToDraft(values: ListingFormValues) {
  return {
    collegeId: values.collegeId,
    title: values.title,
    description: values.description,
    type: values.type,
    gender: values.gender,
    address: values.address,
    area: values.area,
    mapsLink: values.mapsLink,
    latitude: values.latitude,
    longitude: values.longitude,
    monthlyRent: values.monthlyRent,
    deposit: values.deposit === '' ? '0' : values.deposit,
    occupancy: values.occupancy,
    totalBeds: values.totalBeds === '' ? '1' : values.totalBeds,
    amenities: values.amenities,
    houseRules: values.houseRules,
    surroundings: values.surroundings,
  }
}

export interface ListingStepValidation {
  ok: boolean
  errors: Record<string, string>
}

/**
 * Validates the fields on one step against the shared schema. Returns errors
 * keyed by top-level form field so inputs can display them inline.
 */
export function validateListingStep(
  values: ListingFormValues,
  step: ListingFormStepId,
): ListingStepValidation {
  if (step === 'amenities' || step === 'photos') return { ok: true, errors: {} }

  const parsed = listingDraftSchema.safeParse(formValuesToDraft(values))
  if (parsed.success) return { ok: true, errors: {} }

  const allErrors: Record<string, string> = {}
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? '')
    if (key && !(key in allErrors)) allErrors[key] = issue.message
  }

  const stepFields = LISTING_FORM_STEP_FIELDS[step]
  const errors: Record<string, string> = {}
  for (const field of stepFields) {
    const message = allErrors[field]
    if (message) errors[field] = message
  }
  return { ok: Object.keys(errors).length === 0, errors }
}

/** Full-form validation used on the final review step. */
export function validateListingForm(values: ListingFormValues): ListingStepValidation {
  const parsed = listingDraftSchema.safeParse(formValuesToDraft(values))
  if (parsed.success) return { ok: true, errors: {} }

  const errors: Record<string, string> = {}
  for (const issue of parsed.error.issues) {
    const key = String(issue.path[0] ?? '')
    if (key && !(key in errors)) errors[key] = issue.message
  }
  return { ok: false, errors }
}
