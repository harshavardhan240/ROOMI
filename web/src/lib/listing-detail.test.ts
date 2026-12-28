import { describe, expect, it } from 'vitest'

import { publicEnv } from '@/lib/env'
import { formatRent } from '@/lib/format'
import { listingDetailBadges } from '@/lib/listing-badges'
import {
  UUID_PATTERN,
  amenityLabel,
  buildListingJsonLd,
  buildListingMetadata,
  buildMissingListingMetadata,
  listingDistanceLabel,
  listingRatingLabel,
  mapListingDetailRow,
  serializeJsonLd,
  sortDetailPhotos,
  topListingAmenities,
  type ListingDetail,
  type RawListingDetailRow,
} from '@/lib/listing-detail'

const OWNER_ID = '99999999-9999-4999-8999-999999999999'
const LISTING_ID = '11111111-1111-4111-8111-111111111111'
const SITE_URL = 'https://roomi.test'

// Unit tests run without the app's .env.local; give photo URLs a storage base.
if (!publicEnv.supabaseUrl) publicEnv.supabaseUrl = 'https://roomi-test.supabase.co'

function rawRow(overrides: Partial<RawListingDetailRow> = {}): RawListingDetailRow {
  return {
    id: LISTING_ID,
    owner_id: OWNER_ID,
    title: 'Sunrise PG near SRM gate',
    description: 'Freshly painted double sharing rooms with a quiet study terrace.',
    address: 'Ramapuram Main Road',
    maps_link: 'https://maps.google.com/?q=13.03,80.18',
    house_rules: 'No smoking indoors.',
    area: 'Ramapuram',
    type: 'PG',
    gender: 'Boys',
    monthly_rent: 9500,
    deposit: 19000,
    is_available: true,
    vacant_beds: 3,
    total_beds: 6,
    is_featured: true,
    is_verified: true,
    distance_km: 1.25,
    latitude: 13.0337,
    longitude: 80.1794,
    occupancy: ['Double'],
    surroundings: ['SRM Ramapuram', 'Bus stop'],
    wifi: true,
    food: true,
    ac: false,
    laundry: false,
    parking: true,
    hot_water: false,
    cctv: true,
    power_backup: false,
    created_at: '2026-11-20T10:00:00.000Z',
    average_rating: 4.5,
    review_count: 4,
    ...overrides,
  }
}

function detail(overrides: Partial<ListingDetail> = {}): ListingDetail {
  return {
    ...mapListingDetailRow(rawRow(), [
      { path: 'a/two.jpg', display_order: 2, created_at: '2026-11-21T10:00:00.000Z' },
      { path: 'a/one.jpg', display_order: 1, created_at: '2026-11-20T10:00:00.000Z' },
    ]),
    ...overrides,
  }
}

describe('listing detail row mapping', () => {
  it('validates uuid-shaped ids only', () => {
    expect(UUID_PATTERN.test(LISTING_ID)).toBe(true)
    expect(UUID_PATTERN.test('not-a-uuid')).toBe(false)
    expect(UUID_PATTERN.test('rooms/11111111-1111-4111-8111-111111111111')).toBe(false)
  })

  it('maps public fields, sorts photos and keeps the owner id server-side only', () => {
    const mapped = mapListingDetailRow(rawRow(), [
      { path: 'a/two.jpg', display_order: 2 },
      { path: '', display_order: 0 },
      { path: 'a/one.jpg', display_order: 1 },
    ])

    expect(mapped.id).toBe(LISTING_ID)
    expect(mapped.ownerId).toBe(OWNER_ID)
    expect(mapped.monthlyRent).toBe(9500)
    expect(mapped.deposit).toBe(19000)
    expect(mapped.type).toBe('PG')
    expect(mapped.gender).toBe('Boys')
    expect(mapped.amenities).toEqual(['wifi', 'food', 'parking', 'cctv'])
    expect(mapped.photos.map((photo) => photo.path)).toEqual(['a/one.jpg', 'a/two.jpg'])
    expect(mapped.rating).toBe(4.5)
    expect(mapped.reviewCount).toBe(4)
    expect(mapped.available).toBe(true)
    expect(mapped.vacantBeds).toBe(3)
    expect(mapped.totalBeds).toBe(6)
  })

  it('treats zero vacant beds as unavailable and hides ratings without reviews', () => {
    const mapped = mapListingDetailRow(
      rawRow({ vacant_beds: 0, total_beds: 4, is_available: true, average_rating: null, review_count: 0 }),
      null,
    )
    expect(mapped.vacantBeds).toBe(0)
    expect(mapped.available).toBe(false)
    expect(mapped.rating).toBeNull()
    expect(mapped.reviewCount).toBe(0)
    expect(mapped.photos).toEqual([])
  })

  it('falls back to safe defaults for unknown type/gender and missing numbers', () => {
    const mapped = mapListingDetailRow(
      rawRow({
        type: 'Hostel',
        gender: 'Other',
        monthly_rent: null as unknown as number,
        deposit: 'abc' as unknown as number,
        distance_km: null,
        average_rating: null,
        review_count: null,
      }),
      null,
    )
    expect(mapped.type).toBe('PG')
    expect(mapped.gender).toBe('Mixed')
    expect(mapped.monthlyRent).toBe(0)
    expect(mapped.deposit).toBe(0)
    expect(mapped.distanceKm).toBeNull()
    expect(mapped.rating).toBeNull()
  })

  it('does not mutate photo input when sorting', () => {
    const photos = [
      { path: 'b.jpg', display_order: 2 },
      { path: 'a.jpg', display_order: 1 },
    ]
    const sorted = sortDetailPhotos(photos)
    expect(sorted.map((photo) => photo.path)).toEqual(['a.jpg', 'b.jpg'])
    expect(photos.map((photo) => photo.path)).toEqual(['b.jpg', 'a.jpg'])
  })
})

describe('card parity helpers', () => {
  it('orders badges exactly like ListingCard: unavailable, featured, verified, type, gender', () => {
    const badges = listingDetailBadges({
      available: false,
      isFeatured: true,
      isVerified: true,
      type: 'Flat',
      gender: 'Girls',
    })
    expect(badges).toEqual([
      { key: 'unavailable', label: 'Unavailable' },
      { key: 'featured', label: 'Featured' },
      { key: 'verified', label: 'Verified' },
      { key: 'type', label: 'Flat' },
      { key: 'gender', label: 'Girls' },
    ])
  })

  it('omits unavailable/featured/verified badges when not applicable', () => {
    expect(
      listingDetailBadges({
        available: true,
        isFeatured: false,
        isVerified: false,
        type: 'Room',
        gender: 'Mixed',
      }),
    ).toEqual([
      { key: 'type', label: 'Room' },
      { key: 'gender', label: 'Mixed' },
    ])
  })

  it('shows a numeric rating only when reviews exist, otherwise "New" (null)', () => {
    expect(listingRatingLabel({ rating: 4.25, reviewCount: 3 })).toBe('4.3')
    expect(listingRatingLabel({ rating: 4.25, reviewCount: 0 })).toBeNull()
    expect(listingRatingLabel({ rating: null, reviewCount: 0 })).toBeNull()
  })

  it('limits top amenities and reports how many more exist', () => {
    expect(topListingAmenities(['wifi', 'food', 'ac', 'laundry', 'cctv'], 3)).toEqual({
      top: ['wifi', 'food', 'ac'],
      extra: 2,
    })
    expect(topListingAmenities(['wifi'], 3)).toEqual({ top: ['wifi'], extra: 0 })
    expect(amenityLabel('food')).toBe('Food included')
  })

  it('formats the distance label used on cards and detail', () => {
    expect(listingDistanceLabel(1.25)).toBe('1.3 km from campus')
    expect(listingDistanceLabel(null)).toBe('Distance not set')
    expect(listingDistanceLabel(Number.NaN)).toBe('Distance not set')
  })
})

describe('buildListingMetadata', () => {
  it('builds title, description, canonical and Open Graph/Twitter tags from listing data', () => {
    const listing = detail()
    const metadata = buildListingMetadata(listing, { siteUrl: SITE_URL, city: 'Chennai' })

    expect(metadata.title).toBe('Sunrise PG near SRM gate in Ramapuram')
    expect(metadata.description).toContain('PG in Ramapuram, Chennai')
    expect(metadata.description).toContain(formatRent(9500))
    expect(metadata.description).toContain('Freshly painted double sharing rooms')
    expect(metadata.alternates?.canonical).toBe(`${SITE_URL}/listings/${LISTING_ID}`)
    expect(metadata.openGraph).toMatchObject({
      title: 'Sunrise PG near SRM gate in Ramapuram',
      url: `${SITE_URL}/listings/${LISTING_ID}`,
      siteName: 'Roomi',
      locale: 'en_IN',
      type: 'website',
    })
    expect(metadata.openGraph?.images).toEqual([
      { url: listing.photos[0]!.url, alt: 'Photo of Sunrise PG near SRM gate' },
    ])
    expect(metadata.twitter).toMatchObject({
      card: 'summary_large_image',
      title: 'Sunrise PG near SRM gate in Ramapuram',
      images: [listing.photos[0]!.url],
    })
  })

  it('caps the description at 160 characters with an ellipsis', () => {
    const longDescription = Array.from({ length: 60 }, () => 'spacious furnished room').join(' ')
    const metadata = buildListingMetadata(
      detail({ description: longDescription, photos: [] }),
      { siteUrl: SITE_URL, city: 'Chennai' },
    )
    expect(typeof metadata.description).toBe('string')
    expect(metadata.description!.length).toBeLessThanOrEqual(160)
    expect(metadata.description!.endsWith('…')).toBe(true)
  })

  it('falls back to the branded opengraph-image when the listing has no photos', () => {
    const metadata = buildListingMetadata(detail({ photos: [] }), {
      siteUrl: `${SITE_URL}/`,
      city: 'Chennai',
    })
    const fallback = `${SITE_URL}/opengraph-image`
    expect(metadata.openGraph?.images).toEqual([
      { url: fallback, alt: 'Roomi student rooms' },
    ])
    expect(metadata.twitter?.images).toEqual([fallback])
  })

  it('never serializes owner ids or contact details into metadata', () => {
    const metadata = buildListingMetadata(detail(), { siteUrl: SITE_URL })
    expect(JSON.stringify(metadata)).not.toContain(OWNER_ID)
  })

  it('marks missing listings noindex', () => {
    const metadata = buildMissingListingMetadata()
    expect(metadata.title).toBe('Room not found')
    expect(metadata.robots).toEqual({ index: false, follow: false })
  })
})

describe('buildListingJsonLd', () => {
  it('embeds price, availability, area, amenities, photos and aggregate rating', () => {
    const listing = detail()
    const jsonLd = buildListingJsonLd(listing, { siteUrl: SITE_URL, city: 'Chennai' })

    expect(jsonLd['@context']).toBe('https://schema.org')
    expect(jsonLd['@type']).toEqual(['Product', 'Accommodation'])
    expect(jsonLd.name).toBe(listing.title)
    expect(jsonLd.url).toBe(`${SITE_URL}/listings/${LISTING_ID}`)
    expect(jsonLd.image).toEqual(listing.photos.map((photo) => photo.url))
    expect(jsonLd.category).toBe('PG')
    expect(jsonLd.address).toMatchObject({
      '@type': 'PostalAddress',
      addressLocality: 'Ramapuram',
      addressRegion: 'Tamil Nadu',
      addressCountry: 'IN',
    })
    expect(jsonLd.areaServed).toBe('Chennai')
    expect(jsonLd.offers).toMatchObject({
      '@type': 'Offer',
      price: 9500,
      priceCurrency: 'INR',
      availability: 'https://schema.org/InStock',
    })
    expect(jsonLd.amenityFeature).toEqual([
      { '@type': 'LocationFeatureSpecification', name: 'Wi-Fi', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'Food included', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'Parking', value: true },
      { '@type': 'LocationFeatureSpecification', name: 'CCTV', value: true },
    ])
    expect(jsonLd.aggregateRating).toEqual({
      '@type': 'AggregateRating',
      ratingValue: 4.5,
      reviewCount: 4,
      bestRating: 5,
      worstRating: 1,
    })
    expect(jsonLd).not.toHaveProperty('numberOfAccommodationUnits')
  })

  it('marks unavailable rooms OutOfStock and omits aggregateRating without reviews', () => {
    const jsonLd = buildListingJsonLd(
      detail({
        available: false,
        rating: null,
        reviewCount: 0,
        photos: [],
      }),
      { siteUrl: SITE_URL, city: 'Chennai' },
    )
    expect(jsonLd.offers).toMatchObject({ availability: 'https://schema.org/OutOfStock' })
    expect(jsonLd.image).toEqual([`${SITE_URL}/opengraph-image`])
    expect(jsonLd).not.toHaveProperty('aggregateRating')
  })

  it('does not include owner id or contact details', () => {
    const serialized = JSON.stringify(buildListingJsonLd(detail(), { siteUrl: SITE_URL }))
    expect(serialized).not.toContain(OWNER_ID)
    expect(serialized).not.toContain('phone')
    expect(serialized).not.toContain('email')
  })
})

describe('serializeJsonLd', () => {
  it('escapes characters that could break out of a script tag', () => {
    const serialized = serializeJsonLd({
      name: '</script><script>alert(1)</script>',
      separator: '\u2028\u2029',
    })
    expect(serialized).not.toContain('</script>')
    expect(serialized).toContain('\\u003c/script>')
    expect(serialized).not.toContain('\u2028')
    expect(serialized).not.toContain('\u2029')
    expect(JSON.parse(serialized)).toEqual({
      name: '</script><script>alert(1)</script>',
      separator: '\u2028\u2029',
    })
  })
})
