import type { Metadata } from 'next'
import Link from 'next/link'

import { AuthShell } from '@/components/auth/auth-shell'
import { SignupForm } from '@/components/auth/signup-form'
import { firstParam } from '@/lib/search-params'

export const metadata: Metadata = {
  title: 'Create account',
  description:
    'Join Roomi as a student looking for a room near campus or as a PG owner listing rooms.',
}

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const initialRole = firstParam(params.role) === 'owner' ? 'owner' : 'student'

  return (
    <AuthShell
      kicker="Join Roomi"
      title={
        <>
          A room that feels like <em className="italic text-accent">yours.</em>
        </>
      }
      description="Create an account as a student looking for a room, or as a PG owner listing one. It takes under a minute."
      footer={
        <>
          Already have an account?{' '}
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center font-semibold text-accent-strong underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <h2 className="font-display text-2xl font-medium tracking-[-0.02em]">Create your account</h2>
      <p className="mt-1.5 text-sm leading-6 text-muted">
        Pick how you will use Roomi, then set up your sign-in details.
      </p>
      <div className="mt-5">
        <SignupForm initialRole={initialRole} />
      </div>
    </AuthShell>
  )
}
