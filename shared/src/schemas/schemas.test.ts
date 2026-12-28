import { describe, expect, it } from 'vitest'
import { indianPhoneSchema, normalizeIndianPhone } from './phone'
import { signupSchema } from './auth'
import { listingDraftSchema } from './listing'
import { listingFiltersSchema } from './filters'
import { inquirySchema, inquiryStatusUpdateSchema } from './dashboard'

describe('normalizeIndianPhone', () => {
  it.each([
    ['9876543210', '+919876543210'],
    ['+91 98765 43210', '+919876543210'],
    ['098765 43210', '+919876543210'],
    ['91-98765-43210', '+919876543210'],
  ])('normalizes %s', (input, expected) => {
    expect(normalizeIndianPhone(input)).toBe(expected)
  })

  it.each(['12345', '5876543210', '987654321', '98765432101'])(
    'rejects invalid number %s',
    (input) => {
      expect(normalizeIndianPhone(input)).toBeNull()
    },
  )

  it('returns a normalized value from the schema', () => {
    expect(indianPhoneSchema.parse('98765 43210')).toBe('+919876543210')
  })
})

describe('signupSchema', () => {
  const valid = {
    fullName: 'Harsha Vardhan',
    email: 'STUDENT@Example.com',
    password: 'roomi1234',
    roleRequest: 'student' as const,
    acceptTerms: true as const,
  }

  it('accepts a student signup and normalizes email', () => {
    const parsed = signupSchema.parse(valid)
    expect(parsed.email).toBe('student@example.com')
  })

  it('never accepts admin as a requested role', () => {
    const result = signupSchema.safeParse({ ...valid, roleRequest: 'admin' })
    expect(result.success).toBe(false)
  })

  it('rejects weak passwords', () => {
    const result = signupSchema.safeParse({ ...valid, password: 'password' })
    expect(result.success).toBe(false)
  })
})

describe('listingFiltersSchema', () => {
  it('coerces string query params and splits amenities', () => {
    const parsed = listingFiltersSchema.parse({
      type: 'PG',
      minRent: '6000',
      maxRent: '12000',
      amenities: 'wifi,food',
      verifiedOnly: 'true',
    })

    expect(parsed.minRent).toBe(6000)
    expect(parsed.amenities).toEqual(['wifi', 'food'])
    expect(parsed.verifiedOnly).toBe(true)
    expect(parsed.limit).toBe(12)
  })

  it('enforces the server-side page size cap', () => {
    expect(listingFiltersSchema.safeParse({ limit: '1000' }).success).toBe(false)
  })

  it('rejects impossible price ranges', () => {
    expect(listingFiltersSchema.safeParse({ minRent: '20000', maxRent: '5000' }).success).toBe(
      false,
    )
  })
})

describe('listingDraftSchema', () => {
  const valid = {
    collegeId: '11111111-1111-4111-8111-111111111111',
    title: 'Bright single room near SRM Ramapuram',
    description:
      'A quiet, well-lit single room within walking distance of the SRM Ramapuram campus gate.',
    type: 'PG' as const,
    gender: 'Boys' as const,
    address: '12 Bharathi Salai, Ramapuram, Chennai 600089',
    area: 'Ramapuram',
    latitude: 13.0338,
    longitude: 80.18,
    monthlyRent: 8500,
    deposit: 17000,
    occupancy: ['Single' as const],
    amenities: {
      wifi: true,
      food: false,
      ac: false,
      laundry: false,
      parking: true,
      hot_water: true,
      cctv: true,
      power_backup: false,
    },
    houseRules: 'No smoking indoors.',
  }

  it('accepts a complete draft', () => {
    expect(listingDraftSchema.safeParse(valid).success).toBe(true)
  })

  it('requires at least one occupancy option', () => {
    expect(listingDraftSchema.safeParse({ ...valid, occupancy: [] }).success).toBe(false)
  })

  it('accepts valid coordinates anywhere in the world', () => {
    expect(
      listingDraftSchema.safeParse({ ...valid, latitude: 51.5, longitude: -0.12 }).success,
    ).toBe(true)
  })

  it('rejects out-of-range and blank coordinates', () => {
    expect(listingDraftSchema.safeParse({ ...valid, latitude: 91 }).success).toBe(false)
    expect(listingDraftSchema.safeParse({ ...valid, latitude: -91 }).success).toBe(false)
    expect(listingDraftSchema.safeParse({ ...valid, longitude: 181 }).success).toBe(false)
    expect(listingDraftSchema.safeParse({ ...valid, longitude: -181 }).success).toBe(false)
    expect(listingDraftSchema.safeParse({ ...valid, latitude: '' }).success).toBe(false)
    expect(listingDraftSchema.safeParse({ ...valid, longitude: '   ' }).success).toBe(false)
  })
})

describe('inquirySchema', () => {
  const listingId = '11111111-1111-4111-8111-111111111111'

  it('accepts a valid message and trims surrounding whitespace', () => {
    const result = inquirySchema.parse({
      listingId,
      message: '  Hi, is this room available from July?  ',
    })
    expect(result.message).toBe('Hi, is this room available from July?')
  })

  it('rejects invalid listing ids', () => {
    expect(
      inquirySchema.safeParse({ listingId: 'not-a-uuid', message: 'Is this room available?' })
        .success,
    ).toBe(false)
  })

  it('rejects messages that are too short', () => {
    const result = inquirySchema.safeParse({ listingId, message: '   Hi there   ' })
    expect(result.success).toBe(false)
    if (!result.success) {
      expect(result.error.issues[0]?.message).toContain('10 characters')
    }
  })

  it('rejects messages longer than 1000 characters', () => {
    expect(inquirySchema.safeParse({ listingId, message: 'a'.repeat(1001) }).success).toBe(false)
    expect(inquirySchema.safeParse({ listingId, message: 'a'.repeat(1000) }).success).toBe(true)
  })
})

describe('inquiryStatusUpdateSchema', () => {
  const inquiryId = '22222222-2222-4222-8222-222222222222'

  it('accepts the three inquiry statuses', () => {
    for (const status of ['new', 'contacted', 'closed'] as const) {
      expect(inquiryStatusUpdateSchema.safeParse({ inquiryId, status }).success).toBe(true)
    }
  })

  it('rejects unknown statuses and ids', () => {
    expect(
      inquiryStatusUpdateSchema.safeParse({ inquiryId, status: 'visited' }).success,
    ).toBe(false)
    expect(
      inquiryStatusUpdateSchema.safeParse({ inquiryId: 'nope', status: 'closed' }).success,
    ).toBe(false)
  })
})
