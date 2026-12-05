import { z } from 'zod'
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

export const resetPasswordSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string().min(1, 'Confirm your new password.'),
  })
  .refine((values) => values.password === values.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  })

export const onboardingStudentSchema = z.object({
  fullName: fullNameSchema,
  phone: indianPhoneSchema,
  collegeId: z.string().uuid('Choose a college.'),
  collegeYear: z.string().trim().min(1, 'Choose your year.').max(40),
  branch: z.string().trim().min(2, 'Enter your branch.').max(80, 'Branch name is too long.'),
})

export const onboardingOwnerSchema = z.object({
  fullName: fullNameSchema,
  phone: indianPhoneSchema,
})

export type SignupInput = z.infer<typeof signupSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
export type OnboardingStudentInput = z.infer<typeof onboardingStudentSchema>
export type OnboardingOwnerInput = z.infer<typeof onboardingOwnerSchema>
