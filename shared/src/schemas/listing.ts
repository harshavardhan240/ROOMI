import { z } from 'zod'
import { GENDERS, LISTING_TYPES, OCCUPANCY_OPTIONS, PRICE_LIMITS } from '../constants/listing'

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
  // Roomi launches in India. Reject pins outside the country so a mis-click
  // cannot create a listing with a meaningless distance.
  latitude: z.coerce
    .number()
    .min(6, 'Pin must be inside India.')
    .max(38, 'Pin must be inside India.'),
  longitude: z.coerce
    .number()
    .min(68, 'Pin must be inside India.')
    .max(98, 'Pin must be inside India.'),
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
  houseRules: z.string().trim().max(2000, 'House rules are too long.').optional(),
})

export type ListingDraftInput = z.infer<typeof listingDraftSchema>
