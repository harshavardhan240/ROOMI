import type { Role } from '@roomi/shared'

export interface OnboardingProfileFields {
  full_name: string
  phone: string | null
  college_id: string | null
  college_year: string | null
  branch: string | null
  business_name: string | null
  property_area: string | null
  property_count: number | null
  role: Role
}

import { roleHomePath } from './redirect'

/**
 * Whether a profile has every field its role needs. Admins never need
 * onboarding; students need college details; owners need business basics.
 */
export function isOnboardingComplete(profile: OnboardingProfileFields) {
  if (profile.role === 'owner') {
    return Boolean(
      profile.full_name.trim().length >= 2 &&
        profile.phone &&
        profile.business_name &&
        profile.property_area &&
        profile.property_count,
    )
  }

  if (profile.role === 'student') {
    return Boolean(
      profile.full_name.trim().length >= 2 &&
        profile.phone &&
        profile.college_id &&
        profile.college_year &&
        profile.branch,
    )
  }

  return true
}

/**
 * Where a just-authenticated user should land. Only the default dashboard
 * destination is redirected; explicit deep links (e.g. /saved) are preserved.
 */
export function resolvePostAuthDestination(
  next: string,
  profile: OnboardingProfileFields | null,
) {
  if (next !== '/dashboard' || !profile) return next
  if (profile.role !== 'admin' && !isOnboardingComplete(profile)) return '/onboarding'
  return roleHomePath(profile.role)
}
