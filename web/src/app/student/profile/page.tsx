import type { Metadata } from 'next'

import { ProfileSettings } from '@/components/dashboard/profile-settings'
import { requireRole } from '@/lib/auth/session'
import { firstValue } from '@/lib/dashboard'

export const metadata: Metadata = {
  title: 'Student profile',
  description: 'Your Roomi student details, notification preferences, password and account controls.',
}

export default async function StudentProfilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase, user, profile } = await requireRole('student', '/student/profile')
  const updated = firstValue(params.updated) === '1'
  const hasEmailIdentity =
    user.identities?.some((identity) => identity.provider === 'email') ?? false

  let collegeName: string | null = null
  if (profile.college_id) {
    const { data } = await supabase
      .from('colleges')
      .select('name, city')
      .eq('id', profile.college_id)
      .maybeSingle<{ name: string; city: string }>()
    if (data) collegeName = `${data.name} · ${data.city}`
  }

  return (
    <ProfileSettings
      profile={profile}
      userId={user.id}
      email={user.email ?? ''}
      hasEmailIdentity={hasEmailIdentity}
      updated={updated}
      kicker="Student profile"
      title={
        <>
          Your details, <em className="italic text-accent">your rules.</em>
        </>
      }
      description="Update your college details, choose what Roomi notifies you about and manage your account."
      collegeName={collegeName}
      homeHref="/student"
      homeLabel="Back to student home"
    />
  )
}
