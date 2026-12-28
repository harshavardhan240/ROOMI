import { describe, expect, it } from 'vitest'

import {
  DEFAULT_LISTING_FILTERS,
  buildListingSearchParams,
  filterStateFromDefaults,
  hasActiveListingFilters,
  listingFilterChips,
  listingFiltersHref,
  listingFiltersKey,
  removeListingFilterChip,
  sortAmenities,
} from './listings-filters'
import {
  decodeListingCursor,
  encodeListingCursor,
  mapListingRow,
  mapListingsRpcResult,
  parseListingApiFilters,
  parseListingFiltersLenient,
  type RawListingRow,
} from './listings-query'

const ID = '4f1c2a3b-5d6e-4f70-8a91-b2c3d4e5f607'

const RAW_ROW: RawListingRow = {
  id: ID,
  title: 'Sunny PG near gate',
  area: 'Ramapuram',
  address: '  12 Main Road  ',
  type: 'PG',
  gender: 'Boys',
  monthly_rent: '8500',
  deposit: 17000,
  distance_km: '0.45',
  is_verified: true,
  is_featured: false,
  is_available: true,
  vacant_beds: '2',
  total_beds: 4,
  wifi: true,
  food: false,
  ac: true,
  laundry: false,
  parking: true,
  hot_water: false,
  cctv: false,
  power_backup: false,
  average_rating: '4.5',
  review_count: 12,
  first_photo_path: 'owner-id/room.jpg',
  created_at: '2026-12-01T10:00:00.000Z',
}

describe('listing filter URL helpers', () => {
  it('omits default values and keeps amenity order stable', () => {
    const params = buildListingSearchParams(DEFAULT_LISTING_FILTERS)
    expect(params.toString()).toBe('')

    const filters = filterStateFromDefaults({
      amenities: ['power_backup', 'wifi', 'wifi'],
      minRent: 5000,
      maxRent: 12000,
      sort: 'price_asc',
      verifiedOnly: true,
    })
    const query = buildListingSearchParams(filters)
    expect(query.toString()).toBe(
      'minRent=5000&maxRent=12000&amenities=wifi%2Cpower_backup&verifiedOnly=true&sort=price_asc',
    )
    expect(filters.amenities).toEqual(['wifi', 'power_backup'])
    expect(listingFiltersHref(filters)).toBe(
      '/listings?minRent=5000&maxRent=12000&amenities=wifi%2Cpower_backup&verifiedOnly=true&sort=price_asc',
    )
  })

  it('emits availableOnly=false only when unavailable rooms are included', () => {
    expect(
      buildListingSearchParams(filterStateFromDefaults({ availableOnly: false })).toString(),
    ).toBe('availableOnly=false')
    expect(
      buildListingSearchParams(filterStateFromDefaults({ availableOnly: true })).has(
        'availableOnly',
      ),
    ).toBe(false)
  })

  it('includes cursor only when requested and clamps limit', () => {
    const filters = filterStateFromDefaults({ limit: 12 })
    expect(buildListingSearchParams(filters).has('cursor')).toBe(false)
    expect(buildListingSearchParams(filters, { cursor: 'abc' }).get('cursor')).toBe('abc')
    expect(buildListingSearchParams(filterStateFromDefaults({ limit: 999 })).get('limit')).toBe(
      '24',
    )
    expect(buildListingSearchParams(filterStateFromDefaults({ limit: 6 })).get('limit')).toBe('6')
  })

  it('builds active chips and removes them', () => {
    const filters = filterStateFromDefaults({
      q: 'rampuram',
      area: 'Porur',
      type: 'PG',
      gender: 'Girls',
      minRent: 5000,
      maxRent: 12000,
      maxDistanceKm: 3,
      amenities: ['wifi', 'food'],
      verifiedOnly: true,
      availableOnly: false,
    })
    const chips = listingFilterChips(filters)
    expect(chips.map((chip) => chip.id)).toEqual([
      'q',
      'area',
      'type',
      'gender',
      'minRent',
      'maxRent',
      'maxDistanceKm',
      'amenity:wifi',
      'amenity:food',
      'verifiedOnly',
      'availableOnly',
    ])
    expect(hasActiveListingFilters(filters)).toBe(true)

    let next = filters
    for (const chip of chips) next = removeListingFilterChip(next, chip.id)
    expect(hasActiveListingFilters(next)).toBe(false)
    expect(next).toEqual(filterStateFromDefaults())
  })

  it('sorts amenities according to AMENITY_KEYS order', () => {
    expect(sortAmenities(['power_backup', 'wifi', 'ac'])).toEqual(['wifi', 'ac', 'power_backup'])
  })
})

describe('parseListingFiltersLenient', () => {
  it('parses canonical query params and defaults', () => {
    const parsed = parseListingFiltersLenient(
      new URLSearchParams(
        'q=  rampuram &type=PG&gender=Girls&minRent=5000&maxRent=12000&amenities=food,wifi&verifiedOnly=true&availableOnly=false&area=Porur&maxDistanceKm=5&sort=rating&limit=24',
      ),
    )
    expect(parsed).toEqual({
      q: 'rampuram',
      type: 'PG',
      gender: 'Girls',
      minRent: 5000,
      maxRent: 12000,
      amenities: ['wifi', 'food'],
      verifiedOnly: true,
      availableOnly: false,
      area: 'Porur',
      maxDistanceKm: 5,
      sort: 'rating',
      limit: 24,
    })
  })

  it('drops individual invalid fields instead of failing the whole URL', () => {
    const parsed = parseListingFiltersLenient({
      type: 'Villa',
      gender: 'Girls',
      sort: 'weird',
      limit: '500',
      amenities: 'wifi,teleporter,food',
      maxDistanceKm: '99',
      verifiedOnly: 'maybe',
      unknown: 'ignored',
    })

    expect(parsed.type).toBeNull()
    expect(parsed.gender).toBe('Girls')
    expect(parsed.sort).toBe('newest')
    expect(parsed.limit).toBe(12)
    expect(parsed.amenities).toEqual(['wifi', 'food'])
    expect(parsed.maxDistanceKm).toBeNull()
    expect(parsed.verifiedOnly).toBe(false)
  })

  it('drops an inverted rent range but keeps the rest of the filters', () => {
    const parsed = parseListingFiltersLenient({
      minRent: '20000',
      maxRent: '5000',
      type: 'Flat',
    })
    expect(parsed.minRent).toBeNull()
    expect(parsed.maxRent).toBeNull()
    expect(parsed.type).toBe('Flat')
  })

  it('uses the first value for repeated scalar params and accepts string arrays', () => {
    const parsed = parseListingFiltersLenient(new URLSearchParams('type=Room&type=Flat'))
    expect(parsed.type).toBe('Room')
    const fromArrays = parseListingFiltersLenient({ type: ['PG', 'Flat'], q: ['porur'] })
    expect(fromArrays.type).toBe('PG')
    expect(fromArrays.q).toBe('porur')
  })
})

describe('parseListingApiFilters', () => {
  it('accepts strict, valid queries', () => {
    const result = parseListingApiFilters(
      new URLSearchParams(
        'type=PG&gender=Mixed&minRent=5000&maxRent=12000&amenities=wifi&verifiedOnly=true&availableOnly=false&area=Porur&maxDistanceKm=3&sort=price_asc&limit=12',
      ),
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.cursor).toBeNull()
    expect(result.filters).toMatchObject({
      type: 'PG',
      gender: 'Mixed',
      minRent: 5000,
      maxRent: 12000,
      amenities: ['wifi'],
      verifiedOnly: true,
      availableOnly: false,
      area: 'Porur',
      maxDistanceKm: 3,
      sort: 'price_asc',
      limit: 12,
    })
  })

  it.each([
    'type=Villa',
    'gender=Unknown',
    'limit=25',
    'limit=0',
    'minRent=20000&maxRent=5000',
    'amenities=wifi,teleporter',
    'maxDistanceKm=30',
    'verifiedOnly=maybe',
    'sort=random',
    'maxRent=9999999',
  ])('rejects invalid query %s', (query) => {
    expect(parseListingApiFilters(new URLSearchParams(query))).toEqual({
      ok: false,
      error: 'invalid_query',
    })
  })

  it('rejects malformed or mismatched cursors with invalid_cursor', () => {
    const newestCursor = encodeListingCursor('newest', {
      c: '2026-12-01T10:00:00.000Z',
      i: ID,
    })
    expect(
      parseListingApiFilters(new URLSearchParams({ sort: 'newest', cursor: newestCursor })).ok,
    ).toBe(true)

    const mismatched = parseListingApiFilters(
      new URLSearchParams({ sort: 'price_asc', cursor: newestCursor }),
    )
    expect(mismatched).toEqual({ ok: false, error: 'invalid_cursor' })

    const garbage = parseListingApiFilters(new URLSearchParams({ cursor: 'not-a-cursor' }))
    expect(garbage).toEqual({ ok: false, error: 'invalid_cursor' })
  })
})

describe('opaque listing cursors', () => {
  function roundTrip(
    sort: Parameters<typeof encodeListingCursor>[0],
    raw: Record<string, unknown>,
  ) {
    const token = encodeListingCursor(sort, raw)
    const decoded = decodeListingCursor(token, sort)
    expect(decoded).not.toBeNull()
    return decoded
  }

  it('round-trips every supported sort cursor shape', () => {
    expect(roundTrip('newest', { c: '2026-12-01T10:00:00.000Z', i: ID })).toEqual({
      c: '2026-12-01T10:00:00.000Z',
      i: ID,
    })
    expect(roundTrip('price_asc', { r: 8500, i: ID })).toEqual({ r: 8500, i: ID })
    expect(roundTrip('price_desc', { r: '8500', i: ID })).toEqual({ r: 8500, i: ID })
    expect(roundTrip('distance', { d: 0.45, i: ID })).toEqual({ d: 0.45, i: ID })
    expect(roundTrip('distance', { d: null, i: ID })).toEqual({ d: null, i: ID })
    expect(roundTrip('rating', { r: 4.5, c: 12, i: ID })).toEqual({ r: 4.5, c: 12, i: ID })
    expect(roundTrip('rating', { r: null, c: 0, i: ID })).toEqual({ r: null, c: 0, i: ID })
    expect(roundTrip('featured', { f: true, c: '2026-12-01T10:00:00.000Z', i: ID })).toEqual({
      f: true,
      c: '2026-12-01T10:00:00.000Z',
      i: ID,
    })
  })

  it('uses URL-safe base64 without padding', () => {
    const token = encodeListingCursor('newest', { c: '2026-12-01T10:00:00.000Z', i: ID })
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/)
  })

  it('rejects invalid payloads, wrong sorts, tampering and oversized tokens', () => {
    expect(() => encodeListingCursor('newest', { c: 'not-a-date', i: ID })).toThrow()
    expect(() =>
      encodeListingCursor('newest', { c: '2026-12-01T10:00:00.000Z', i: 'nope' }),
    ).toThrow()
    expect(() => encodeListingCursor('price_asc', { r: -5, i: ID })).toThrow()
    expect(() => encodeListingCursor('rating', { r: 'great', c: 1, i: ID })).toThrow()
    expect(() =>
      encodeListingCursor('featured', { f: 'yes', c: '2026-12-01T10:00:00.000Z', i: ID }),
    ).toThrow()

    const token = encodeListingCursor('newest', { c: '2026-12-01T10:00:00.000Z', i: ID })
    expect(decodeListingCursor(token, 'price_asc')).toBeNull()
    expect(decodeListingCursor('', 'newest')).toBeNull()
    expect(decodeListingCursor('eyJ2IjoyfQ', 'newest')).toBeNull()
    expect(decodeListingCursor('!!!', 'newest')).toBeNull()
    expect(decodeListingCursor('A'.repeat(201), 'newest')).toBeNull()
  })
})

describe('RPC result mapping', () => {
  it('maps rows to card data with coerced numbers and whitelisted amenities', () => {
    const mapped = mapListingRow(RAW_ROW)
    expect(mapped).toEqual({
      id: ID,
      title: 'Sunny PG near gate',
      area: 'Ramapuram',
      address: '12 Main Road',
      type: 'PG',
      gender: 'Boys',
      monthlyRent: 8500,
      deposit: 17000,
      distanceKm: 0.45,
      rating: 4.5,
      reviewCount: 12,
      isVerified: true,
      isFeatured: false,
      amenities: ['wifi', 'ac', 'parking'],
      photoPath: 'owner-id/room.jpg',
      isAvailable: true,
      vacantBeds: 2,
      totalBeds: 4,
      createdAt: '2026-12-01T10:00:00.000Z',
    })
  })

  it('marks zero-vacancy listings unavailable and handles missing values', () => {
    const mapped = mapListingRow({
      ...RAW_ROW,
      vacant_beds: 0,
      total_beds: null,
      distance_km: null,
      average_rating: null,
      review_count: null,
      address: '   ',
      first_photo_path: null,
    })
    expect(mapped.isAvailable).toBe(false)
    expect(mapped.vacantBeds).toBe(0)
    expect(mapped.totalBeds).toBe(0)
    expect(mapped.distanceKm).toBeNull()
    expect(mapped.rating).toBeNull()
    expect(mapped.reviewCount).toBe(0)
    expect(mapped.address).toBeNull()
    expect(mapped.photoPath).toBeNull()
  })

  it('wraps the RPC cursor and returns null when there is no next page', () => {
    const result = mapListingsRpcResult(
      {
        items: [RAW_ROW],
        next_cursor: { c: '2026-12-01T10:00:00.000Z', i: ID },
      },
      'newest',
    )
    expect(result.items).toHaveLength(1)
    expect(result.nextCursor).toBeTruthy()
    expect(decodeListingCursor(result.nextCursor ?? '', 'newest')).toEqual({
      c: '2026-12-01T10:00:00.000Z',
      i: ID,
    })

    const lastPage = mapListingsRpcResult({ items: [], next_cursor: null }, 'newest')
    expect(lastPage).toEqual({ items: [], nextCursor: null })
  })

  it('rejects malformed RPC payloads', () => {
    expect(() => mapListingsRpcResult(null, 'newest')).toThrow()
    expect(() => mapListingsRpcResult({ items: 'nope' }, 'newest')).toThrow()
    expect(() => mapListingsRpcResult({ items: [], next_cursor: { i: ID } }, 'newest')).toThrow()
  })
})

describe('canonical filter keys', () => {
  it('treats equivalent filter objects as the same request key', () => {
    const a = filterStateFromDefaults({ amenities: ['food', 'wifi'], limit: 12 })
    const b = filterStateFromDefaults({ amenities: ['wifi', 'food'] })
    expect(listingFiltersKey(a)).toBe(listingFiltersKey(b))
  })
})
