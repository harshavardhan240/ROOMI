import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { roleHomePath } from '@/lib/auth/redirect'
import { requireUser } from '@/lib/auth/session'

export const metadata: Metadata = {
  title: 'Account settings',
}

/** Legacy profile path. Each role has its own profile settings page. */
export default async function ProfileRedirectPage() {
  const { profile } = await requireUser('/profile')
  redirect(`${roleHomePath(profile.role)}/profile`)
}
