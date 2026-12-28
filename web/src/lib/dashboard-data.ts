import type { ListingStatus, ListingType, Gender, OccupancyOption, AmenityKey } from '@roomi/shared'

export const PUBLIC_LISTING_COLUMNS =
  'id, title, description, address, maps_link, house_rules, area, type, gender, monthly_rent, deposit, is_available, vacant_beds, total_beds, is_featured, is_verified, distance_km, latitude, longitude, occupancy, surroundings, wifi, food, ac, laundry, parking, hot_water, cctv, power_backup, status, created_at, listing_photos(path, display_order, created_at)'

export const OWNER_LISTING_COLUMNS =
  'id, title, area, type, gender, monthly_rent, deposit, is_available, vacant_beds, total_beds, vacancy_reserved:total_beds, status, rejection_reason, is_featured, featured_until, view_count, filled_via_platform, created_at, updated_at, listing_photos(path, display_order, created_at)'

export interface ListingPhotoRow {
  path: string
  display_order: number | null
  created_at?: string | null
}

export interface PublicListingRow {
  id: string
  title: string
  description: string
  address: string
  maps_link: string | null
  house_rules: string | null
  area: string
  type: ListingType
  gender: Gender
  monthly_rent: number
  deposit: number
  is_available: boolean
  vacant_beds: number
  total_beds: number
  is_featured: boolean
  is_verified: boolean
  distance_km: number | string | null
  latitude: number
  longitude: number
  occupancy: OccupancyOption[] | null
  surroundings: string[] | null
  wifi: boolean
  food: boolean
  ac: boolean
  laundry: boolean
  parking: boolean
  hot_water: boolean
  cctv: boolean
  power_backup: boolean
  status: ListingStatus
  created_at: string
  listing_photos?: ListingPhotoRow[] | null
}

export interface OwnerListingRow {
  id: string
  title: string
  area: string
  type: ListingType
  gender: Gender
  monthly_rent: number
  deposit: number
  is_available: boolean
  vacant_beds: number
  total_beds: number
  status: ListingStatus
  rejection_reason: string | null
  is_featured: boolean
  featured_until: string | null
  view_count: number
  filled_via_platform: boolean
  created_at: string
  updated_at: string
  listing_photos?: ListingPhotoRow[] | null
}

export function sortListingPhotos(photos: ListingPhotoRow[] | null | undefined): ListingPhotoRow[] {
  return [...(photos ?? [])]
    .filter((photo) => Boolean(photo.path))
    .sort((first, second) => {
      const order = (first.display_order ?? 0) - (second.display_order ?? 0)
      if (order !== 0) return order
      return (first.created_at ?? '').localeCompare(second.created_at ?? '')
    })
}

export function firstListingPhotoPath(listing: {
  listing_photos?: ListingPhotoRow[] | null
}): string | null {
  return sortListingPhotos(listing.listing_photos)[0]?.path ?? null
}

export function listingAmenityKeys(listing: {
  wifi: boolean
  food: boolean
  ac: boolean
  laundry: boolean
  parking: boolean
  hot_water: boolean
  cctv: boolean
  power_backup: boolean
}): AmenityKey[] {
  const entries: Array<[AmenityKey, boolean]> = [
    ['wifi', listing.wifi],
    ['food', listing.food],
    ['ac', listing.ac],
    ['laundry', listing.laundry],
    ['parking', listing.parking],
    ['hot_water', listing.hot_water],
    ['cctv', listing.cctv],
    ['power_backup', listing.power_backup],
  ]
  return entries.filter(([, enabled]) => enabled).map(([key]) => key)
}

export function formatDistance(
  listing: { distance_km: number | string | null },
  collegeCoordinates?: { latitude: number; longitude: number } | null,
  listingCoordinates?: { latitude: number; longitude: number } | null,
) {
  if (listing.distance_km !== null && listing.distance_km !== undefined) {
    const value = Number(listing.distance_km)
    if (Number.isFinite(value)) return `${value.toFixed(1)} km`
  }
  if (collegeCoordinates && listingCoordinates) {
    const km = haversineKm(
      collegeCoordinates.latitude,
      collegeCoordinates.longitude,
      listingCoordinates.latitude,
      listingCoordinates.longitude,
    )
    if (Number.isFinite(km)) return `${km.toFixed(1)} km`
  }
  return 'Distance not set'
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const toRad = (value: number) => (value * Math.PI) / 180
  const earthRadiusKm = 6371
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function sanitizeSearchText(value: string | undefined) {
  if (!value) return ''
  return value
    .replace(/[,()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
}

export function parsePageParam(value: string | string[] | undefined, totalPages: number) {
  const raw = Number(Array.isArray(value) ? value[0] : value)
  if (!Number.isFinite(raw) || raw < 1) return 1
  return Math.min(Math.floor(raw), Math.max(1, totalPages))
}

export function parsePageNumber(value: string | string[] | undefined) {
  const raw = Number(Array.isArray(value) ? value[0] : value)
  if (!Number.isFinite(raw) || raw < 1) return 1
  return Math.min(Math.floor(raw), 500)
}
