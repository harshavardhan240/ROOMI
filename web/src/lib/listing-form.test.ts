import { describe, expect, it } from 'vitest'

import {
  emptyListingFormValues,
  formValuesToDraft,
  listingRecordToFormValues,
  validateListingForm,
  validateListingStep,
} from './listing-form'

const validValues = {
  ...emptyListingFormValues(),
  collegeId: '11111111-1111-4111-8111-111111111111',
  title: 'Bright single room near SRM gate',
  description:
    'A quiet, well-lit single room with attached bath, study desk and filtered water, a short walk from campus.',
  type: 'PG' as const,
  gender: 'Boys' as const,
  address: '12 College Road, Ramapuram, Chennai',
  area: 'Ramapuram',
  latitude: '13.0337',
  longitude: '80.1794',
  monthlyRent: '8500',
  deposit: '17000',
  occupancy: ['Single' as const],
  amenities: { ...emptyListingFormValues().amenities, wifi: true },
  houseRules: 'No visitors after 10 pm.',
}

describe('listing form validation', () => {
  it('validates each step independently and the whole form at review', () => {
    expect(validateListingStep(validValues, 'basics').ok).toBe(true)
    expect(validateListingStep({ ...validValues, title: 'Short' }, 'basics')).toMatchObject({
      ok: false,
      errors: { title: expect.any(String) },
    })
    expect(
      validateListingStep({ ...validValues, latitude: '51.5', longitude: '-0.12' }, 'location').ok,
    ).toBe(true)
    expect(validateListingStep({ ...validValues, latitude: '91' }, 'location').errors).toHaveProperty(
      'latitude',
    )
    expect(validateListingStep({ ...validValues, occupancy: [] }, 'pricing').errors).toHaveProperty(
      'occupancy',
    )
    expect(validateListingForm(validValues).ok).toBe(true)
  })

  it('coerces numeric inputs and keeps empty deposit as zero', () => {
    const draft = formValuesToDraft({ ...validValues, deposit: '' })
    expect(draft.deposit).toBe('0')
    expect(validateListingForm({ ...validValues, deposit: '' }).ok).toBe(true)
  })

  it('maps a listing row with sorted photos into editable values', () => {
    const values = listingRecordToFormValues({
      college_id: validValues.collegeId,
      title: validValues.title,
      description: validValues.description,
      type: 'PG',
      gender: 'Boys',
      address: validValues.address,
      area: validValues.area,
      maps_link: 'https://maps.google.com/?q=13.03,80.17',
      latitude: 13.0337,
      longitude: 80.1794,
      monthly_rent: 8500,
      deposit: 17000,
      occupancy: ['Single'],
      wifi: true,
      food: false,
      ac: false,
      laundry: false,
      parking: false,
      hot_water: false,
      cctv: false,
      power_backup: false,
      house_rules: 'No visitors after 10 pm.',
      listing_photos: [
        { path: 'user/cover.webp', display_order: 0 },
        { path: 'user/second.webp', display_order: 1 },
      ],
    })
    expect(values.photos.map((photo) => photo.path)).toEqual(['user/cover.webp', 'user/second.webp'])
    expect(values.amenities.wifi).toBe(true)
    expect(values.monthlyRent).toBe('8500')
  })
})
