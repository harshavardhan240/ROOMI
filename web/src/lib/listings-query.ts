import {
  AMENITY_KEYS,
  GENDERS,
  LISTING_TYPES,
  PAGE_SIZE,
  listingFiltersBaseSchema,
  listingFiltersSchema,
  type Gender,
  type ListingSort,
  type ListingType,
} from '@roomi/shared'

import {
  sortAmenities,
  type BrowseListing,
  type BrowseResult,
  type ListingFiltersState,
} from '@/lib/listings-filters'

export type SearchParamsSource = URLSearchParams | Record<string, string | string[] | undefined>

type RawCandidate = Record<string, unknown>

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SCALAR_KEYS = [
  'q',
  'area',
  'type',
  'gender',
  'minRent',
  'maxRent',
  'verifiedOnly',
  'availableOnly',
  'maxDistanceKm',
  'sort',
  'cursor',
  'limit',
] as const

function toRecord(source: SearchParamsSource): Record<string, string | string[] | undefined> {
  if (!(source instanceof URLSearchParams)) return source
  const record: Record<string, string | string[] | undefined> = {}
  for (const key of new Set(source.keys())) {
    const values = source.getAll(key)
    record[key] = values.length > 1 ? values : values[0]
  }
  return record
}

function firstScalar(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0]
  return value
}

function readAmenityEntries(value: string | string[] | undefined): string[] {
  if (value === undefined) return []
  const values = Array.isArray(value) ? value : [value]
  const entries = values
    .flatMap((entry) => entry.split(','))
    .map((entry) => entry.trim())
    .filter(Boolean)
  return Array.from(new Set(entries))
}

function buildCandidate(source: SearchParamsSource, lenientAmenities: boolean): RawCandidate {
  const record = toRecord(source)
  const candidate: RawCandidate = {}

  for (const key of SCALAR_KEYS) {
    const value = firstScalar(record[key])
    if (value === undefined || value === '') continue
    candidate[key] = value
  }

  const amenities = readAmenityEntries(record.amenities)
  const filtered = lenientAmenities
    ? amenities.filter((amenity) => (AMENITY_KEYS as readonly string[]).includes(amenity))
    : amenities
  if (filtered.length > 0) candidate.amenities = filtered

  return candidate
}

type ParsedFilters = ReturnType<typeof listingFiltersBaseSchema.parse>

function normalizeParsedFilters(parsed: ParsedFilters): ListingFiltersState {
  return {
    q: parsed.q?.trim() ?? '',
    type: parsed.type ?? null,
    gender: parsed.gender ?? null,
    minRent: parsed.minRent ?? null,
    maxRent: parsed.maxRent ?? null,
    amenities: sortAmenities(parsed.amenities ?? []),
    verifiedOnly: parsed.verifiedOnly ?? false,
    availableOnly: parsed.availableOnly ?? true,
    area: parsed.area?.trim() ?? '',
    maxDistanceKm: parsed.maxDistanceKm ?? null,
    sort: parsed.sort ?? 'newest',
    limit: parsed.limit ?? PAGE_SIZE,
  }
}

function parseDroppingInvalidFields(candidate: RawCandidate): ParsedFilters {
  const working = { ...candidate }
  for (let attempt = 0; attempt < SCALAR_KEYS.length + 2; attempt += 1) {
    const result = listingFiltersBaseSchema.safeParse(working)
    if (result.success) return result.data

    const badKeys = new Set(
      result.error.issues
        .map((issue) => (typeof issue.path[0] === 'string' ? issue.path[0] : ''))
        .filter(Boolean),
    )
    let removed = false
    for (const key of badKeys) {
      if (key in working) {
        delete working[key]
        removed = true
      }
    }
    if (!removed) break
  }
  return listingFiltersBaseSchema.parse({})
}

/**
 * Lenient parser for page renders: invalid or unknown individual params are
 * dropped so a stale bookmarked URL still renders results instead of failing.
 */
export function parseListingFiltersLenient(source: SearchParamsSource): ListingFiltersState {
  const candidate = buildCandidate(source, true)
  let parsed = parseDroppingInvalidFields(candidate)

  if (
    parsed.minRent !== undefined &&
    parsed.maxRent !== undefined &&
    parsed.minRent > parsed.maxRent
  ) {
    delete candidate.minRent
    delete candidate.maxRent
    parsed = parseDroppingInvalidFields(candidate)
  }

  return normalizeParsedFilters(parsed)
}

export type ListingApiFiltersResult =
  | { ok: true; filters: ListingFiltersState; cursor: string | null }
  | { ok: false; error: 'invalid_query' | 'invalid_cursor' }

/** Strict parser for `/api/listings`; any bad filter or cursor returns 400. */
export function parseListingApiFilters(source: SearchParamsSource): ListingApiFiltersResult {
  const candidate = buildCandidate(source, false)
  const result = listingFiltersSchema.safeParse(candidate)
  if (!result.success) return { ok: false, error: 'invalid_query' }

  const filters = normalizeParsedFilters(result.data)
  const cursor = result.data.cursor ?? null
  if (cursor && !decodeListingCursor(cursor, filters.sort)) {
    return { ok: false, error: 'invalid_cursor' }
  }
  return { ok: true, filters, cursor }
}

export class InvalidListingCursorError extends Error {
  constructor() {
    super('Invalid listing cursor.')
    this.name = 'InvalidListingCursorError'
  }
}

function encodeBase64Url(value: string): string {
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function decodeBase64Url(value: string): string {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('Invalid base64url input')
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

function readUuid(value: unknown): string | null {
  return typeof value === 'string' && UUID_PATTERN.test(value) ? value : null
}

function readDateString(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null
  return Number.isNaN(Date.parse(value)) ? null : value
}

function readInteger(value: unknown, min = 0): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && value >= min) return value
  if (typeof value === 'string' && /^\d+$/.test(value)) {
    const parsed = Number(value)
    if (Number.isSafeInteger(parsed) && parsed >= min) return parsed
  }
  return null
}

function readNumber(value: unknown, min = 0): number | null {
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim()
        ? Number(value)
        : NaN
  if (!Number.isFinite(parsed) || parsed < min) return null
  return parsed
}

type CursorFields = Record<string, string | number | boolean | null>

function buildCursorFields(sort: ListingSort, raw: Record<string, unknown>): CursorFields | null {
  const i = readUuid(raw.i)
  if (!i) return null

  switch (sort) {
    case 'newest': {
      const c = readDateString(raw.c)
      return c ? { c, i } : null
    }
    case 'price_asc':
    case 'price_desc': {
      const r = readInteger(raw.r)
      return r === null ? null : { r, i }
    }
    case 'distance': {
      if (!('d' in raw)) return null
      if (raw.d === null) return { d: null, i }
      const d = readNumber(raw.d)
      return d === null ? null : { d, i }
    }
    case 'rating': {
      if (!('r' in raw)) return null
      const r = raw.r === null ? null : readNumber(raw.r)
      if (raw.r !== null && r === null) return null
      const c = readInteger(raw.c)
      return c === null ? null : { r, c, i }
    }
    case 'featured': {
      if (typeof raw.f !== 'boolean') return null
      const c = readDateString(raw.c)
      return c ? { f: raw.f, c, i } : null
    }
    default:
      return null
  }
}

export function encodeListingCursor(sort: ListingSort, raw: unknown): string {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid listing cursor payload.')
  }
  const fields = buildCursorFields(sort, raw as Record<string, unknown>)
  if (!fields) throw new Error('Invalid listing cursor payload.')
  return encodeBase64Url(JSON.stringify({ v: 1, s: sort, ...fields }))
}

/** Returns the RPC-ready cursor object, or null when the token is invalid. */
export function decodeListingCursor(
  token: string,
  expectedSort: ListingSort,
): Record<string, unknown> | null {
  if (!token || token.length > 200) return null
  try {
    const payload: unknown = JSON.parse(decodeBase64Url(token))
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null
    const record = payload as Record<string, unknown>
    if (record.v !== 1 || record.s !== expectedSort) return null
    return buildCursorFields(expectedSort, record)
  } catch {
    return null
  }
}

export interface RawListingRow {
  id: string
  title: string
  area: string
  address: string | null
  type: string
  gender: string
  monthly_rent: number | string
  deposit: number | string
  distance_km: number | string | null
  is_verified: boolean
  is_featured: boolean
  is_available: boolean
  vacant_beds: number | string | null
  total_beds: number | string | null
  wifi: boolean
  food: boolean
  ac: boolean
  laundry: boolean
  parking: boolean
  hot_water: boolean
  cctv: boolean
  power_backup: boolean
  average_rating: number | string | null
  review_count: number | string | null
  first_photo_path: string | null
  created_at: string
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function mapListingRow(row: RawListingRow): BrowseListing {
  const type = (LISTING_TYPES as readonly string[]).includes(row.type)
    ? (row.type as ListingType)
    : 'PG'
  const gender = (GENDERS as readonly string[]).includes(row.gender)
    ? (row.gender as Gender)
    : 'Mixed'
  const vacantBeds = Math.max(0, Math.trunc(toNumber(row.vacant_beds) ?? 0))
  const totalBeds = Math.max(vacantBeds, Math.trunc(toNumber(row.total_beds) ?? vacantBeds))
  const amenities = AMENITY_KEYS.filter((key) => Boolean(row[key]))

  return {
    id: row.id,
    title: row.title,
    area: row.area,
    address: row.address?.trim() || null,
    type,
    gender,
    monthlyRent: Math.max(0, Math.round(toNumber(row.monthly_rent) ?? 0)),
    deposit: Math.max(0, Math.round(toNumber(row.deposit) ?? 0)),
    distanceKm: toNumber(row.distance_km),
    rating: toNumber(row.average_rating),
    reviewCount: Math.max(0, Math.round(toNumber(row.review_count) ?? 0)),
    isVerified: Boolean(row.is_verified),
    isFeatured: Boolean(row.is_featured),
    amenities,
    photoPath: row.first_photo_path || null,
    isAvailable: Boolean(row.is_available) && vacantBeds > 0,
    vacantBeds,
    totalBeds,
    createdAt: row.created_at,
  }
}

export function mapListingsRpcResult(payload: unknown, sort: ListingSort): BrowseResult {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new Error('Unexpected listings response.')
  }
  const record = payload as { items?: unknown; next_cursor?: unknown }
  if (!Array.isArray(record.items)) {
    throw new Error('Unexpected listings response.')
  }
  const items = (record.items as RawListingRow[]).map(mapListingRow)

  let nextCursor: string | null = null
  if (record.next_cursor !== null && record.next_cursor !== undefined) {
    nextCursor = encodeListingCursor(sort, record.next_cursor)
  }

  return { items, nextCursor }
}
