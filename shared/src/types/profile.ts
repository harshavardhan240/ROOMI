import type { ISODateString, UUID } from './common'
import type { VerificationStatus } from './entities'

export type Role = 'student' | 'owner' | 'admin'

export interface NotificationPreferences {
  matches: boolean
  enquiries: boolean
  updates: boolean
}

/** Mirrors a row in `profiles`. Private fields never leave the server for other users. */
export interface Profile {
  id: UUID
  full_name: string
  avatar_url: string | null
  phone: string | null
  role: Role
  college_id: UUID | null
  college_year: string | null
  branch: string | null
  business_name?: string | null
  property_area?: string | null
  property_count?: number | null
  notification_preferences?: NotificationPreferences
  id_verification_status?: VerificationStatus
  verification_requested_at?: ISODateString | null
  created_at: ISODateString
}

/** Safe public subset exposed by the `public_profiles` view. */
export interface PublicProfile {
  id: UUID
  full_name: string
  avatar_url: string | null
  role: Role
}
