import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { roleHomePath } from '@/lib/auth/redirect'
import { requireUser } from '@/lib/auth/session'

export const metadata: Metadata = {
  title: 'Messages',
}

/**
 * Legacy messages path. Contact history lives under each role's dashboard:
 * students track enquiries and owners track leads per listing.
 */
export default async function ChatRedirectPage() {
  const { profile } = await requireUser('/chat')
  if (profile.role === 'student') redirect('/student/enquiries')
  if (profile.role === 'owner') redirect('/owner/enquiries')
  redirect(roleHomePath(profile.role))
}
