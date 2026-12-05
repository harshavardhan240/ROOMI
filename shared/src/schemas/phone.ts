import { z } from 'zod'

const PHONE_ERROR = 'Enter a valid 10-digit Indian mobile number.'

/**
 * Accepts "+91 98765 43210", "098765 43210" or "9876543210" and returns
 * "+919876543210". Returns null when the number is not a valid Indian mobile.
 */
export function normalizeIndianPhone(input: string): string | null {
  const digits = input.replace(/\D/g, '')

  let local = digits
  if (digits.length === 12 && digits.startsWith('91')) local = digits.slice(2)
  else if (digits.length === 11 && digits.startsWith('0')) local = digits.slice(1)

  return /^[6-9]\d{9}$/.test(local) ? `+91${local}` : null
}

export const indianPhoneSchema = z
  .string()
  .trim()
  .min(1, PHONE_ERROR)
  .superRefine((value, ctx) => {
    if (!normalizeIndianPhone(value)) {
      ctx.addIssue({ code: 'custom', message: PHONE_ERROR })
    }
  })
  .transform((value) => normalizeIndianPhone(value) ?? value)
