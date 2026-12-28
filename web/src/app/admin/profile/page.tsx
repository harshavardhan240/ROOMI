import type { Metadata } from 'next'

import { ProfileSettings } from '@/components/dashboard/profile-settings'
import { requireRole } from '@/lib/auth/session'
import { firstValue } from '@/lib/dashboard'

export const metadata: Metadata = {
  title: 'Admin profile',
  description: 'Your Roomi admin account details, password and account controls.',
}

export default async function AdminProfilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { user, profile } = await requireRole('admin', '/admin/profile')
  const updated = firstValue(params.updated) === '1'
  const hasEmailIdentity =
    user.identities?.some((identity) => identity.provider === 'email') ?? false

  return (
    <ProfileSettings
      profile={profile}
      userId={user.id}
      email={user.email ?? ''}
      hasEmailIdentity={hasEmailIdentity}
      updated={updated}
      kicker="Admin profile"
      title={
        <>
          Your admin <em className="italic text-accent">account.</em>
        </>
      }
      description="Review the details on your Roomi admin account, change your password and manage your sign-in. Admin access is granted by an existing admin and is never created at signup."
      homeHref="/admin"
      homeLabel="Back to admin console"
    />
  )
}
