import { z } from 'zod'

import {
  AMENITY_KEYS,
  ENQUIRY_SOURCES,
  ENQUIRY_STATUSES,
  GENDERS,
  PRICE_LIMITS,
  SUPPORT_TOPICS,
} from '../constants/listing'
import { INQUIRY_MESSAGE_LIMITS, INQUIRY_STATUSES } from '../constants/inquiry'
import { REPORT_REASON_VALUES } from '../constants/profile'

function emptyToUndefined(value: unknown) {
  if (typeof value === 'string' && value.trim() === '') return undefined
  return value
}

const optionalText = (max: number) =>
  z.preprocess(emptyToUndefined, z.string().trim().max(max).optional())

const optionalInt = (min: number, max: number) =>
  z.preprocess(emptyToUndefined, z.coerce.number().int().min(min).max(max).optional())

const amenitiesFormList = z.preprocess(
  (value) => {
    if (value === undefined || value === null || value === '') return []
    if (Array.isArray(value)) {
      return value.map((entry) => String(entry).trim()).filter(Boolean)
    }
    if (typeof value === 'string') {
      return value
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean)
    }
    return value
  },
  z.array(z.enum(AMENITY_KEYS)).max(AMENITY_KEYS.length),
)

/** Student alert: budget, area, gender and amenities for one saved search. */
export const savedSearchSchema = z
  .object({
    name: z.string().trim().min(2, 'Give this alert a name.').max(80, 'Keep the name under 80 characters.'),
    area: optionalText(80),
    minRent: optionalInt(PRICE_LIMITS.minRent, PRICE_LIMITS.maxRent),
    maxRent: optionalInt(PRICE_LIMITS.minRent, PRICE_LIMITS.maxRent),
    gender: z.preprocess(emptyToUndefined, z.enum(GENDERS).optional()),
    amenities: amenitiesFormList,
  })
  .refine(
    (value) =>
      value.minRent === undefined ||
      value.maxRent === undefined ||
      value.minRent <= value.maxRent,
    {
      message: 'Minimum rent cannot be more than maximum rent.',
      path: ['minRent'],
    },
  )

export const savedSearchToggleSchema = z.object({
  searchId: z.string().uuid(),
  active: z.enum(['true', 'false']),
})

export const contactLogSchema = z.object({
  listingId: z.string().uuid(),
  source: z.enum(ENQUIRY_SOURCES).default('message'),
})

export const enquiryStatusUpdateSchema = z.object({
  enquiryId: z.string().uuid(),
  status: z.enum(ENQUIRY_STATUSES),
})

/** Student inquiry sent from a listing detail page to that listing's owner. */
export const inquirySchema = z.object({
  listingId: z.string().uuid('Choose a room to inquire about.'),
  message: z
    .string()
    .trim()
    .min(
      INQUIRY_MESSAGE_LIMITS.min,
      `Write at least ${INQUIRY_MESSAGE_LIMITS.min} characters so the owner knows how to help.`,
    )
    .max(
      INQUIRY_MESSAGE_LIMITS.max,
      `Keep your message under ${INQUIRY_MESSAGE_LIMITS.max} characters.`,
    ),
})

export type InquiryInput = z.infer<typeof inquirySchema>

export const inquiryStatusUpdateSchema = z.object({
  inquiryId: z.string().uuid(),
  status: z.enum(INQUIRY_STATUSES),
})

export type InquiryStatusUpdateInput = z.infer<typeof inquiryStatusUpdateSchema>

export const listingReportSchema = z.object({
  listingId: z.string().uuid(),
  reason: z.enum(REPORT_REASON_VALUES),
  description: z.string().trim().max(1000, 'Keep details under 1000 characters.').default(''),
})

export const reviewSchema = z.object({
  listingId: z.string().uuid(),
  rating: z.coerce
    .number()
    .int('Choose a rating from 1 to 5.')
    .min(1, 'Choose a rating from 1 to 5.')
    .max(5, 'Choose a rating from 1 to 5.'),
  comment: z
    .string()
    .trim()
    .min(10, 'Share at least 10 characters so other students can learn from it.')
    .max(2000, 'Keep your review under 2000 characters.'),
})

export const reviewEditSchema = reviewSchema.omit({ listingId: true }).extend({
  reviewId: z.string().uuid(),
})

export const reviewReplySchema = z.object({
  reviewId: z.string().uuid(),
  reply: z
    .string()
    .trim()
    .min(2, 'Write a short reply.')
    .max(2000, 'Keep your reply under 2000 characters.'),
})

export const reviewReportSchema = z.object({
  reviewId: z.string().uuid(),
  reason: z.enum(REPORT_REASON_VALUES),
  description: z.string().trim().max(1000, 'Keep details under 1000 characters.').default(''),
})

export const notificationPreferencesSchema = z.object({
  matches: z.boolean(),
  enquiries: z.boolean(),
  updates: z.boolean(),
})

export const supportRequestSchema = z.object({
  topic: z.enum(SUPPORT_TOPICS),
  listingId: z.preprocess(emptyToUndefined, z.string().uuid().optional()),
  message: z
    .string()
    .trim()
    .min(10, 'Tell us a little more (at least 10 characters).')
    .max(2000, 'Keep your note under 2000 characters.'),
})

export const verificationRequestSchema = z.object({
  message: z.preprocess(
    emptyToUndefined,
    z
      .string()
      .trim()
      .min(10, 'Add a short note between 10 and 2000 characters.')
      .max(2000, 'Keep your note under 2000 characters.')
      .optional(),
  ),
})

export const listingCapacitySchema = z
  .object({
    listingId: z.string().uuid(),
    totalBeds: z.coerce
      .number()
      .int('Total beds must be a whole number.')
      .min(1, 'Add at least one bed.')
      .max(200, 'For more than 200 beds, contact support.'),
    vacantBeds: z.coerce
      .number()
      .int('Vacant beds must be a whole number.')
      .min(0, 'Vacant beds cannot be negative.')
      .max(200, 'Vacant beds cannot exceed 200.'),
  })
  .refine((value) => value.vacantBeds <= value.totalBeds, {
    message: 'Vacant beds cannot be more than total beds.',
    path: ['vacantBeds'],
  })

export const markListingFilledSchema = z.object({
  listingId: z.string().uuid(),
  foundThrough: z.enum(['true', 'false']),
})
