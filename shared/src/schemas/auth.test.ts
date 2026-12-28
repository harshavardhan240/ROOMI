import { describe, expect, it } from 'vitest'
import {
  changePasswordSchema,
  deleteAccountSchema,
  onboardingOwnerSchema,
  onboardingStudentSchema,
  resetPasswordSchema,
  signupSchema,
  verifyResetCodeSchema,
} from './auth'

const COLLEGE_ID = '11111111-1111-4111-8111-111111111111'

describe('signupSchema role requests', () => {
  const valid = {
    fullName: 'Harsha Vardhan',
    email: 'student@example.com',
    password: 'roomi1234',
    roleRequest: 'owner' as const,
    acceptTerms: true as const,
  }

  it('allows student and owner but never admin', () => {
    expect(signupSchema.safeParse(valid).success).toBe(true)
    expect(signupSchema.safeParse({ ...valid, roleRequest: 'student' }).success).toBe(true)
    expect(signupSchema.safeParse({ ...valid, roleRequest: 'admin' }).success).toBe(false)
    expect(signupSchema.safeParse({ ...valid, roleRequest: 'superadmin' }).success).toBe(false)
  })

  it('requires accepting the terms', () => {
    expect(signupSchema.safeParse({ ...valid, acceptTerms: false }).success).toBe(false)
  })
})

describe('password schemas', () => {
  it('requires matching confirmation on reset', () => {
    const mismatch = { password: 'roomi1234', confirmPassword: 'roomi12345' }
    expect(resetPasswordSchema.safeParse(mismatch).success).toBe(false)
    expect(
      resetPasswordSchema.safeParse({ password: 'roomi1234', confirmPassword: 'roomi1234' }).success,
    ).toBe(true)
  })

  it('enforces password strength', () => {
    const weak = { password: 'password', confirmPassword: 'password' }
    expect(resetPasswordSchema.safeParse(weak).success).toBe(false)
    expect(resetPasswordSchema.safeParse({ password: 'short1', confirmPassword: 'short1' }).success).toBe(
      false,
    )
  })
})

describe('changePasswordSchema', () => {
  const currentPassword = 'RoomiTest123!'

  it('accepts a new password with matching confirmation', () => {
    const parsed = changePasswordSchema.safeParse({
      currentPassword,
      password: 'NewRoomiPass456!',
      confirmPassword: 'NewRoomiPass456!',
    })
    expect(parsed.success).toBe(true)
  })

  it('rejects a mismatch or reusing the current password', () => {
    expect(
      changePasswordSchema.safeParse({
        currentPassword,
        password: 'NewRoomiPass456!',
        confirmPassword: 'DifferentPass456!',
      }).success,
    ).toBe(false)
    expect(
      changePasswordSchema.safeParse({
        currentPassword,
        password: currentPassword,
        confirmPassword: currentPassword,
      }).success,
    ).toBe(false)
  })

  it('allows a Google-only account to set a password without a current one', () => {
    expect(
      changePasswordSchema.safeParse({
        password: 'NewRoomiPass456!',
        confirmPassword: 'NewRoomiPass456!',
      }).success,
    ).toBe(true)
  })
})

describe('verifyResetCodeSchema', () => {
  it('accepts numeric codes and strips spaces and dashes', () => {
    expect(verifyResetCodeSchema.parse({ code: '12345678' }).code).toBe('12345678')
    expect(verifyResetCodeSchema.parse({ code: ' 1234 5678 ' }).code).toBe('12345678')
    expect(verifyResetCodeSchema.parse({ code: '123-456-78' }).code).toBe('12345678')
  })

  it('rejects empty, alphabetic, short and overly long codes', () => {
    expect(verifyResetCodeSchema.safeParse({ code: '' }).success).toBe(false)
    expect(verifyResetCodeSchema.safeParse({ code: 'abcdefgh' }).success).toBe(false)
    expect(verifyResetCodeSchema.safeParse({ code: '12345' }).success).toBe(false)
    expect(verifyResetCodeSchema.safeParse({ code: '12345678901' }).success).toBe(false)
  })
})

describe('deleteAccountSchema', () => {
  it('only accepts the exact confirmation word', () => {
    expect(deleteAccountSchema.safeParse({ confirmation: 'DELETE' }).success).toBe(true)
    expect(deleteAccountSchema.safeParse({ confirmation: 'delete' }).success).toBe(false)
    expect(deleteAccountSchema.safeParse({ confirmation: ' DELETE ' }).success).toBe(false)
    expect(deleteAccountSchema.safeParse({ confirmation: '' }).success).toBe(false)
  })
})

describe('onboardingStudentSchema', () => {
  const valid = {
    fullName: 'Harsha Vardhan',
    phone: '98765 43210',
    collegeId: COLLEGE_ID,
    collegeYear: '2nd Year',
    branch: 'Computer Science',
  }

  it('normalizes the Indian mobile number', () => {
    const parsed = onboardingStudentSchema.parse(valid)
    expect(parsed.phone).toBe('+919876543210')
  })

  it('rejects invalid phone numbers, colleges and years', () => {
    expect(onboardingStudentSchema.safeParse({ ...valid, phone: '12345' }).success).toBe(false)
    expect(onboardingStudentSchema.safeParse({ ...valid, collegeId: 'not-a-uuid' }).success).toBe(
      false,
    )
    expect(onboardingStudentSchema.safeParse({ ...valid, collegeYear: '6th year' }).success).toBe(
      false,
    )
    expect(onboardingStudentSchema.safeParse({ ...valid, branch: '' }).success).toBe(false)
  })
})

describe('onboardingOwnerSchema', () => {
  const valid = {
    fullName: 'Lakshmi Narayanan',
    phone: '+91 98765 43210',
    businessName: 'Moonlight Residency',
    propertyArea: 'Ramapuram',
    propertyCount: '12',
  }

  it('coerces the property count and normalizes the phone', () => {
    const parsed = onboardingOwnerSchema.parse(valid)
    expect(parsed.propertyCount).toBe(12)
    expect(parsed.phone).toBe('+919876543210')
  })

  it('requires business basics and a sensible count', () => {
    expect(onboardingOwnerSchema.safeParse({ ...valid, businessName: '' }).success).toBe(false)
    expect(onboardingOwnerSchema.safeParse({ ...valid, propertyArea: '' }).success).toBe(false)
    expect(onboardingOwnerSchema.safeParse({ ...valid, propertyCount: '0' }).success).toBe(false)
    expect(onboardingOwnerSchema.safeParse({ ...valid, propertyCount: '501' }).success).toBe(false)
    expect(onboardingOwnerSchema.safeParse({ ...valid, propertyCount: '2.5' }).success).toBe(false)
  })
})
