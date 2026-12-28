import type { Metadata } from 'next'
import Link from 'next/link'

import { AuthShell } from '@/components/auth/auth-shell'
import { GoogleAuthButton } from '@/components/auth/google-auth-button'
import { LoginForm } from '@/components/auth/login-form'
import { FormMessage } from '@/components/ui/form-message'
import { safeNextPath } from '@/lib/auth/redirect'
import { firstParam } from '@/lib/search-params'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to Roomi to manage your saved rooms, messages and profile.',
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const next = safeNextPath(firstParam(params.next), '/dashboard')
  const notice = firstParam(params.notice)
  const error = firstParam(params.error)
  const reason = firstParam(params.reason)

  return (
    <AuthShell
      kicker="Welcome back"
      title={
        <>
          Good to see you <em className="italic text-accent">again.</em>
        </>
      }
      description="Sign in to pick up where you left off — your saved rooms, owner tools and account settings are right where you left them."
      footer={
        <>
          New to Roomi?{' '}
          <Link
            href="/signup"
            className="inline-flex min-h-11 items-center font-semibold text-accent-strong underline-offset-4 hover:underline"
          >
            Create an account
          </Link>
        </>
      }
    >
      <h2 className="font-display text-2xl font-medium tracking-[-0.02em]">Sign in</h2>
      <p className="mt-1.5 text-sm leading-6 text-muted">
        Use your email and password, or continue with Google.
      </p>

      <div className="mt-5 space-y-3">
        {notice === 'password-updated' ? (
          <FormMessage tone="success">
            Password updated. Sign in with your new password to continue.
          </FormMessage>
        ) : null}
        {reason === 'session' ? (
          <FormMessage tone="info">Please sign in again to continue.</FormMessage>
        ) : null}
        {error === 'oauth' ? (
          <FormMessage>
            Google sign-in did not complete. Try again, or use your email and password.
          </FormMessage>
        ) : null}
        {error === 'auth-link' ? (
          <FormMessage>
            That link or code is invalid or has expired. Request a new verification link or
            password reset code and try again.
          </FormMessage>
        ) : null}
      </div>

      <div className="mt-5 space-y-4">
        <GoogleAuthButton next={next === '/dashboard' ? undefined : next} />

        <div className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">
          <span aria-hidden className="h-px flex-1 bg-foreground/10" />
          or sign in with email
          <span aria-hidden className="h-px flex-1 bg-foreground/10" />
        </div>

        <LoginForm next={next} />
      </div>
    </AuthShell>
  )
}
