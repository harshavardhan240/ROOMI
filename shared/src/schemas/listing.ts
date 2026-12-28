import { z } from 'zod'
import { GENDERS, LISTING_TYPES, OCCUPANCY_OPTIONS, PRICE_LIMITS, SURROUNDINGS_LIMITS } from '../constants/listing'

export const listingAmenitiesSchema = z.object({
  wifi: z.boolean().default(false),
  food: z.boolean().default(false),
  ac: z.boolean().default(false),
  laundry: z.boolean().default(false),
  parking: z.boolean().default(false),
  hot_water: z.boolean().default(false),
  cctv: z.boolean().default(false),
  power_backup: z.boolean().default(false),
})

const coordinateSchema = (label: 'Latitude' | 'Longitude', limit: number) =>
  z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.coerce
      .number({ error: `Enter a valid ${label.toLowerCase()}.` })
      .min(-limit, `${label} must be between -${limit} and ${limit}.`)
      .max(limit, `${label} must be between -${limit} and ${limit}.`),
  )

/**
 * Shared by the multi-step owner form and the server action that saves it.
 * The server always re-parses with this schema before writing.
 */
export const listingDraftSchema = z.object({
  collegeId: z.string().uuid('Choose a college.'),
  title: z.string().trim().min(10, 'Give the listing a clear title.').max(120),
  description: z
    .string()
    .trim()
    .min(40, 'Describe the place in at least 40 characters.')
    .max(4000, 'Description is too long.'),
  type: z.enum(LISTING_TYPES),
  gender: z.enum(GENDERS),
  address: z.string().trim().min(10, 'Enter the full address.').max(300),
  area: z.string().trim().min(2, 'Enter the area.').max(80),
  mapsLink: z
    .string()
    .trim()
    .url('Enter a valid Google Maps link.')
    .max(500)
    .optional()
    .or(z.literal('')),
  latitude: coordinateSchema('Latitude', 90),
  longitude: coordinateSchema('Longitude', 180),
  monthlyRent: z.coerce
    .number()
    .int('Rent must be a whole number.')
    .min(PRICE_LIMITS.minRent, 'Rent is too low.')
    .max(PRICE_LIMITS.maxRent, 'Rent is too high.'),
  deposit: z.coerce
    .number()
    .int('Deposit must be a whole number.')
    .min(PRICE_LIMITS.minDeposit)
    .max(PRICE_LIMITS.maxDeposit, 'Deposit is too high.'),
  occupancy: z
    .array(z.enum(OCCUPANCY_OPTIONS))
    .min(1, 'Choose at least one occupancy type.')
    .max(4),
  amenities: listingAmenitiesSchema,
  totalBeds: z.coerce
    .number()
    .int('Total beds must be a whole number.')
    .min(1, 'Add at least one bed or room.')
    .max(200, 'For more than 200 beds, contact Roomi support.')
    .default(1),
  surroundings: z
    .array(
      z
        .string()
        .trim()
        .min(1, 'Surrounding tags cannot be empty.')
        .max(SURROUNDINGS_LIMITS.maxLength, 'Keep each tag under 40 characters.'),
    )
    .max(SURROUNDINGS_LIMITS.maxTags, 'Add up to 8 surrounding tags.')
    .default([]),
  houseRules: z.string().trim().max(2000, 'House rules are too long.').optional(),
})

export type ListingDraftInput = z.infer<typeof listingDraftSchema>
