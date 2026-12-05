import type { ISODateString, UUID } from './common'

export type Role = 'student' | 'owner' | 'admin'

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
  created_at: ISODateString
}

/** Safe public subset exposed by the `public_profiles` view. */
export interface PublicProfile {
  id: UUID
  full_name: string
  avatar_url: string | null
  role: Role
}
