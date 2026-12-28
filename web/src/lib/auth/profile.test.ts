import { describe, expect, it } from 'vitest'
import {
  type OnboardingProfileFields,
  isOnboardingComplete,
  resolvePostAuthDestination,
} from './profile'

const student: OnboardingProfileFields = {
  full_name: 'Harsha Vardhan',
  phone: '+919876543210',
  college_id: '11111111-1111-4111-8111-111111111111',
  college_year: '2nd Year',
  branch: 'Computer Science',
  business_name: null,
  property_area: null,
  property_count: null,
  role: 'student',
}

const owner: OnboardingProfileFields = {
  full_name: 'Lakshmi Narayanan',
  phone: '+919876543210',
  college_id: null,
  college_year: null,
  branch: null,
  business_name: 'Moonlight Residency',
  property_area: 'Ramapuram',
  property_count: 12,
  role: 'owner',
}

describe('isOnboardingComplete', () => {
  it('requires phone, college, year and branch for students', () => {
    expect(isOnboardingComplete(student)).toBe(true)
    expect(isOnboardingComplete({ ...student, phone: null })).toBe(false)
    expect(isOnboardingComplete({ ...student, college_id: null })).toBe(false)
    expect(isOnboardingComplete({ ...student, college_year: null })).toBe(false)
    expect(isOnboardingComplete({ ...student, branch: '' })).toBe(false)
    expect(isOnboardingComplete({ ...student, full_name: ' ' })).toBe(false)
  })

  it('requires phone and business basics for owners', () => {
    expect(isOnboardingComplete(owner)).toBe(true)
    expect(isOnboardingComplete({ ...owner, phone: null })).toBe(false)
    expect(isOnboardingComplete({ ...owner, business_name: null })).toBe(false)
    expect(isOnboardingComplete({ ...owner, property_area: '' })).toBe(false)
    expect(isOnboardingComplete({ ...owner, property_count: null })).toBe(false)
  })

  it('treats admins as always complete', () => {
    expect(
      isOnboardingComplete({
        ...student,
        role: 'admin',
        phone: null,
        college_id: null,
        college_year: null,
        branch: null,
      }),
    ).toBe(true)
  })
})

describe('resolvePostAuthDestination', () => {
  it('sends incomplete accounts to onboarding instead of the dashboard', () => {
    expect(resolvePostAuthDestination('/dashboard', { ...student, phone: null })).toBe(
      '/onboarding',
    )
    expect(resolvePostAuthDestination('/dashboard', { ...owner, business_name: null })).toBe(
      '/onboarding',
    )
    expect(resolvePostAuthDestination('/dashboard', null)).toBe('/dashboard')
  })

  it('keeps complete accounts, admins and explicit deep links on their target', () => {
    expect(resolvePostAuthDestination('/dashboard', student)).toBe('/student')
    expect(resolvePostAuthDestination('/dashboard', owner)).toBe('/owner')
    expect(
      resolvePostAuthDestination('/dashboard', { ...student, role: 'admin', phone: null }),
    ).toBe('/admin')
    expect(resolvePostAuthDestination('/saved', { ...student, phone: null })).toBe('/saved')
  })
})
