import type { Metadata } from 'next'
import {
  AMENITIES,
  AMENITY_KEYS,
  GENDERS,
  LISTING_TYPE_LABELS,
  LISTING_TYPES,
  type AmenityKey,
  type Gender,
  type ListingType,
  type OccupancyOption,
} from '@roomi/shared'

import { siteConfig } from '@/config/site'
import { formatRent } from '@/lib/format'
import { listingPhotoUrl } from '@/lib/listings'

export {
  listingDetailBadges,
  type ListingDetailBadge,
  type ListingDetailBadgeKey,
} from '@/lib/listing-badges'

/**
 * Pure, client-safe helpers for the public listing detail page.
 *
 * Everything shared with `ListingCard` (availability, badges, rating label,
 * amenities, photo URLs, artwork fallback) is derived here so SSR pages,
 * metadata, JSON-LD and unit tests all use one source of truth. Nothing in
 * this module selects owner contact details.
 */

/** Public columns for the cached detail loader (no phone/email columns exist here). */
export const PUBLIC_LISTING_DETAIL_COLUMNS =
  'id, owner_id, title, description, address, maps_link, house_rules, area, type, gender, monthly_rent, deposit, is_available, vacant_beds, total_beds, is_featured, is_verified, distance_km, latitude, longitude, occupancy, surroundings, wifi, food, ac, laundry, parking, hot_water, cctv, power_backup, created_at, average_rating, review_count'

export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface RawListingDetailRow {
  id: string
  owner_id: string
  title: string
  description: string
  address: string
  maps_link: string | null
  house_rules: string | null
  area: string
  type: string
  gender: string
  monthly_rent: number | string
  deposit: number | string
  is_available: boolean
  vacant_beds: number | string | null
  total_beds: number | string | null
  is_featured: boolean
  is_verified: boolean
  distance_km: number | string | null
  latitude: number | string
  longitude: number | string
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
  created_at: string
  average_rating: number | string | null
  review_count: number | string | null
}

export interface RawListingPhoto {
  path: string
  display_order: number | null
  created_at?: string | null
}

export interface ListingDetailPhoto {
  path: string
  url: string
}

export interface ListingDetail {
  id: string
  /** Listing owner id. Never rendered or serialized into metadata/JSON-LD. */
  ownerId: string
  title: string
  description: string
  address: string
  mapsLink: string | null
  houseRules: string | null
  area: string
  type: ListingType
  gender: Gender
  monthlyRent: number
  deposit: number
  distanceKm: number | null
  latitude: number
  longitude: number
  occupancy: OccupancyOption[]
  surroundings: string[]
  amenities: AmenityKey[]
  isVerified: boolean
  isFeatured: boolean
  /** Card parity: listed as available AND at least one vacant bed. */
  available: boolean
  vacantBeds: number
  totalBeds: number
  rating: number | null
  reviewCount: number
  photos: ListingDetailPhoto[]
  createdAt: string
}

function toFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function sortDetailPhotos(photos: RawListingPhoto[] | null | undefined): RawListingPhoto[] {
  return [...(photos ?? [])]
    .filter((photo) => Boolean(photo.path))
    .sort((first, second) => {
      const order = (first.display_order ?? 0) - (second.display_order ?? 0)
      if (order !== 0) return order
      return (first.created_at ?? '').localeCompare(second.created_at ?? '')
    })
}

/** Maps a `listings_with_stats` row + photo rows into the public detail view model. */
export function mapListingDetailRow(
  row: RawListingDetailRow,
  photos: RawListingPhoto[] | null | undefined,
): ListingDetail {
  const type = (LISTING_TYPES as readonly string[]).includes(row.type)
    ? (row.type as ListingType)
    : 'PG'
  const gender = (GENDERS as readonly string[]).includes(row.gender)
    ? (row.gender as Gender)
    : 'Mixed'
  const vacantBeds = Math.max(0, Math.trunc(toFiniteNumber(row.vacant_beds) ?? 0))
  const totalBeds = Math.max(vacantBeds, Math.trunc(toFiniteNumber(row.total_beds) ?? vacantBeds))
  const amenities = AMENITY_KEYS.filter((key) => Boolean(row[key]))
  const reviewCount = Math.max(0, Math.trunc(toFiniteNumber(row.review_count) ?? 0))
  const rawRating = toFiniteNumber(row.average_rating)
  const rating = reviewCount > 0 && rawRating !== null ? rawRating : null
  const photoRows = sortDetailPhotos(photos)
    .map((photo) => ({ path: photo.path, url: listingPhotoUrl(photo.path) }))
    .filter((photo): photo is ListingDetailPhoto => Boolean(photo.url))

  return {
    id: row.id,
    ownerId: row.owner_id,
    title: row.title,
    description: row.description,
    address: row.address,
    mapsLink: row.maps_link,
    houseRules: row.house_rules,
    area: row.area,
    type,
    gender,
    monthlyRent: Math.max(0, Math.round(toFiniteNumber(row.monthly_rent) ?? 0)),
    deposit: Math.max(0, Math.round(toFiniteNumber(row.deposit) ?? 0)),
    distanceKm: toFiniteNumber(row.distance_km),
    latitude: toFiniteNumber(row.latitude) ?? 0,
    longitude: toFiniteNumber(row.longitude) ?? 0,
    occupancy: Array.isArray(row.occupancy) ? row.occupancy : [],
    surroundings: Array.isArray(row.surroundings)
      ? row.surroundings.filter((tag) => typeof tag === 'string' && tag.trim().length > 0)
      : [],
    amenities,
    isVerified: Boolean(row.is_verified),
    isFeatured: Boolean(row.is_featured),
    available: Boolean(row.is_available) && vacantBeds > 0,
    vacantBeds,
    totalBeds,
    rating,
    reviewCount,
    photos: photoRows,
    createdAt: row.created_at,
  }
}

/** Card parity: rating only when at least one review exists, otherwise "New". */
export function listingRatingLabel(listing: {
  rating: number | null
  reviewCount: number
}): string | null {
  return listing.rating !== null && listing.reviewCount > 0 ? listing.rating.toFixed(1) : null
}

export function listingBudgetLabel(listing: { monthlyRent: number; deposit: number }): string {
  return `${formatRent(listing.monthlyRent)}/month, ${formatRent(listing.deposit)} deposit`
}

export function topListingAmenities(
  amenities: readonly AmenityKey[],
  limit = 3,
): { top: AmenityKey[]; extra: number } {
  const top = amenities.slice(0, limit)
  return { top, extra: Math.max(0, amenities.length - top.length) }
}

export function amenityLabel(key: AmenityKey): string {
  return AMENITIES.find((amenity) => amenity.key === key)?.label ?? key
}

export function listingDistanceLabel(distanceKm: number | null): string {
  return distanceKm !== null && Number.isFinite(distanceKm)
    ? `${distanceKm.toFixed(1)} km from campus`
    : 'Distance not set'
}

function canonicalListingUrl(id: string, siteUrl: string): string {
  const base = siteUrl.replace(/\/+$/, '')
  return `${base}/listings/${encodeURIComponent(id)}`
}

function fallbackSocialImageUrl(siteUrl: string): string {
  const base = siteUrl.replace(/\/+$/, '')
  return `${base}/opengraph-image`
}

function collapseWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim()
}

function truncateAtWord(value: string, maxLength: number): string {
  const clean = collapseWhitespace(value)
  if (clean.length <= maxLength) return clean
  const cut = clean.slice(0, Math.max(0, maxLength - 1))
  const lastSpace = cut.lastIndexOf(' ')
  const trimmed = (lastSpace > Math.floor(maxLength * 0.6) ? cut.slice(0, lastSpace) : cut).trim()
  return `${trimmed.replace(/[.,;:!?-]+$/, '')}…`
}

export interface ListingMetadataOptions {
  siteUrl?: string
  city?: string
}

/** SEO title, description, canonical, Open Graph and Twitter metadata. */
export function buildListingMetadata(
  listing: ListingDetail,
  options: ListingMetadataOptions = {},
): Metadata {
  const siteUrl = options.siteUrl ?? siteConfig.url
  const city = options.city ?? siteConfig.primaryCollege.city
  const canonical = canonicalListingUrl(listing.id, siteUrl)
  const title = `${listing.title} in ${listing.area}`
  const rentLabel = formatRent(listing.monthlyRent)
  const typeLabel = LISTING_TYPE_LABELS[listing.type] ?? listing.type
  const lead = `${typeLabel} in ${listing.area}, ${city} from ${rentLabel}/month.`
  const detailText = collapseWhitespace(listing.description)
  const description = truncateAtWord(detailText ? `${lead} ${detailText}` : lead, 160)
  const photo = listing.photos[0]
  const image = photo?.url ?? fallbackSocialImageUrl(siteUrl)
  const imageAlt = photo ? `Photo of ${listing.title}` : `${siteConfig.name} student rooms`

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: siteConfig.name,
      locale: 'en_IN',
      type: 'website',
      images: [{ url: image, alt: imageAlt }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  }
}

/** Metadata for invalid, deleted or non-approved listing ids (noindex). */
export function buildMissingListingMetadata(): Metadata {
  return {
    title: 'Room not found',
    description: 'This room listing is not available on Roomi or may have been removed.',
    robots: { index: false, follow: false },
  }
}

/**
 * schema.org payload for the listing. Uses `Product` + `Accommodation` so
 * price/availability and the room's amenities/area are both machine readable.
 */
export function buildListingJsonLd(
  listing: ListingDetail,
  options: ListingMetadataOptions = {},
): Record<string, unknown> {
  const siteUrl = options.siteUrl ?? siteConfig.url
  const city = options.city ?? siteConfig.primaryCollege.city
  const canonical = canonicalListingUrl(listing.id, siteUrl)
  const imageUrls =
    listing.photos.length > 0
      ? listing.photos.map((photo) => photo.url)
      : [fallbackSocialImageUrl(siteUrl)]
  const description = collapseWhitespace(listing.description) || listing.title

  const jsonLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': ['Product', 'Accommodation'],
    name: listing.title,
    description,
    url: canonical,
    image: imageUrls,
    category: LISTING_TYPE_LABELS[listing.type] ?? listing.type,
    brand: { '@type': 'Brand', name: siteConfig.name },
    address: {
      '@type': 'PostalAddress',
      addressLocality: listing.area,
      addressRegion: siteConfig.primaryCollege.state,
      addressCountry: 'IN',
    },
    areaServed: city,
    offers: {
      '@type': 'Offer',
      url: canonical,
      price: listing.monthlyRent,
      priceCurrency: 'INR',
      availability: listing.available
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      priceSpecification: {
        '@type': 'UnitPriceSpecification',
        price: listing.monthlyRent,
        priceCurrency: 'INR',
        unitCode: 'MON',
      },
    },
    amenityFeature: listing.amenities.map((key) => ({
      '@type': 'LocationFeatureSpecification',
      name: amenityLabel(key),
      value: true,
    })),
  }

  if (listing.rating !== null && listing.reviewCount > 0) {
    jsonLd.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: Number(listing.rating.toFixed(2)),
      reviewCount: listing.reviewCount,
      bestRating: 5,
      worstRating: 1,
    }
  }

  return jsonLd
}

/** Safe JSON.stringify for embedding inside a `<script>` tag. */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029')
}
