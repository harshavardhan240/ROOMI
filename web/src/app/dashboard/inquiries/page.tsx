import { redirect } from 'next/navigation'

import { requireUser } from '@/lib/auth/session'

/**
 * Role-aware alias for inquiries. Owners land on the async inquiry inbox;
 * students go to their enquiries page; admins return to the admin console.
 */
export default async function DashboardInquiriesPage() {
  const { profile } = await requireUser('/dashboard/inquiries')
  if (profile.role === 'owner') redirect('/owner/inquiries')
  if (profile.role === 'student') redirect('/student/enquiries')
  redirect('/admin')
}
