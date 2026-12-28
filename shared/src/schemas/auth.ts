import { z } from 'zod'
import { COLLEGE_YEARS } from '../constants/profile'
import { indianPhoneSchema } from './phone'

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, 'Please enter your name.')
  .max(80, 'Name is too long.')
  .regex(/^[\p{L}\p{M} .'-]+$/u, 'Use letters, spaces, apostrophes and hyphens only.')

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Enter a valid email address.')
  .max(254, 'Email is too long.')

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters.')
  .max(72, 'Use 72 characters or fewer.')
  .regex(/[A-Za-z]/, 'Include at least one letter.')
  .regex(/\d/, 'Include at least one number.')

export const signupSchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema,
  password: passwordSchema,
  /**
   * A request only. The server decides the final role; "admin" is deliberately
   * not an allowed value anywhere in this schema.
   */
  roleRequest: z.enum(['student', 'owner'], {
    error: 'Choose student or owner.',
  }),
  acceptTerms: z.literal(true, {
    error: 'Accept the terms to continue.',
  }),
})

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Enter your password.'),
})

export const forgotPasswordSchema = z.object({
  email: emailSchema,
})

/**
 * Security code emailed for a password change. Supabase sends a numeric OTP
 * (8 digits on the current project); spaces and dashes are ignored so users
 * can paste it in any common format.
 */
export const verifyResetCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .transform((value) => value.replace(/[\s-]/g, ''))
    .refine((value) => /^\d{6,10}$/.test(value), {
      message: 'Enter the code from your email (numbers only).',
    }),
})

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })

/**
 * Signed-in password change from the profile page. `currentPassword` is
 * required only for accounts that already have an email/password identity;
 * the server checks it before accepting the change.
 */
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().max(72, 'Password is too long.').optional().default(''),
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })
  .refine(
    (values) => !values.currentPassword || values.password !== values.currentPassword,
    {
      message: 'Choose a password you have not used here before.',
      path: ['password'],
    },
  )

export const deleteAccountSchema = z.object({
  confirmation: z.literal('DELETE', {
    error: 'Type DELETE in capitals to confirm account deletion.',
  }),
})

export const onboardingStudentSchema = z.object({
  fullName: fullNameSchema,
  phone: indianPhoneSchema,
  collegeId: z.string().uuid('Choose a college.'),
  collegeYear: z.enum(COLLEGE_YEARS, {
    error: 'Choose your year.',
  }),
  branch: z.string().trim().min(2, 'Enter your branch.').max(80, 'Branch name is too long.'),
})

export const onboardingOwnerSchema = z.object({
  fullName: fullNameSchema,
  phone: indianPhoneSchema,
  businessName: z
    .string()
    .trim()
    .min(2, 'Enter your PG or business name.')
    .max(160, 'Business name is too long.'),
  propertyArea: z
    .string()
    .trim()
    .min(2, 'Enter the area where your property is.')
    .max(120, 'Area name is too long.'),
  propertyCount: z.coerce
    .number({ error: 'Enter how many rooms or properties you manage.' })
    .int('Use a whole number.')
    .min(1, 'Enter at least 1.')
    .max(500, 'Enter 500 or fewer.'),
})

export type SignupInput = z.infer<typeof signupSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>
export type VerifyResetCodeInput = z.infer<typeof verifyResetCodeSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>
export type DeleteAccountInput = z.infer<typeof deleteAccountSchema>
export type OnboardingStudentInput = z.infer<typeof onboardingStudentSchema>
export type OnboardingOwnerInput = z.infer<typeof onboardingOwnerSchema>
