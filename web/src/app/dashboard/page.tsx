import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { roleHomePath } from '@/lib/auth/redirect'
import { requireUser } from '@/lib/auth/session'

export const metadata: Metadata = {
  title: 'Dashboard',
}

/**
 * Legacy dashboard path. Signed-in users are sent to the home screen for
 * their own role; each role dashboard is protected separately.
 */
export default async function DashboardPage() {
  const { profile } = await requireUser('/dashboard')
  redirect(roleHomePath(profile.role))
}
