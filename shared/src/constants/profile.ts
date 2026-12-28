import type { ReportReason } from '../types/entities'
import type { Role } from '../types/profile'

export const ROLES = ['student', 'owner', 'admin'] as const satisfies readonly Role[]

export const ROLE_LABELS: Record<Role, string> = {
  student: 'Student',
  owner: 'Owner',
  admin: 'Admin',
}

export const COLLEGE_YEARS = [
  '1st Year',
  '2nd Year',
  '3rd Year',
  '4th Year',
  '5th Year',
  'Graduate',
] as const

export const REPORT_REASON_VALUES = [
  'fake_listing',
  'wrong_price',
  'already_rented',
  'rude_owner',
  'scam',
  'other',
] as const satisfies readonly ReportReason[]

export const REPORT_REASONS: ReadonlyArray<{ value: ReportReason; label: string }> = [
  { value: 'fake_listing', label: 'Looks fake or misleading' },
  { value: 'wrong_price', label: 'Rent or deposit is wrong' },
  { value: 'already_rented', label: 'Place is already taken' },
  { value: 'rude_owner', label: 'Owner behaved inappropriately' },
  { value: 'scam', label: 'I think this is a scam' },
  { value: 'other', label: 'Something else' },
]
