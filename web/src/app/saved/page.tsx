import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { roleHomePath } from '@/lib/auth/redirect'
import { requireUser } from '@/lib/auth/session'

export const metadata: Metadata = {
  title: 'Saved rooms',
}

/** Legacy saved path. Students go to their saved rooms; other roles go home. */
export default async function SavedRedirectPage() {
  const { profile } = await requireUser('/saved')
  if (profile.role === 'student') redirect('/student/saved')
  redirect(roleHomePath(profile.role))
}
