import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { requireRole } from '@/lib/auth/session'

export const metadata: Metadata = {
  title: 'Add a listing',
}

/** Legacy owner add-listing path. */
export default async function AddListingRedirectPage() {
  await requireRole('owner', '/add-listing')
  redirect('/owner/listings/new')
}
