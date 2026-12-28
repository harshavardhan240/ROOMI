import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { KeyRound } from 'lucide-react'

import { AuthShell } from '@/components/auth/auth-shell'
import { ResetPasswordForm } from '@/components/auth/reset-password-form'
import { RECOVERY_COOKIE } from '@/lib/auth/constants'
import { roleHomePath } from '@/lib/auth/redirect'
import { getViewer } from '@/lib/auth/session'

export const metadata: Metadata = {
  title: 'Choose a new password',
  description: 'Set a new password for your Roomi account.',
}

const RESET_HIGHLIGHTS = [
  'Use at least 8 characters with a letter and a number',
  'Reset codes work once and expire quickly',
  'We sign out your other devices once the password changes',
]

export const dynamic = 'force-dynamic'

export default async function ResetPasswordPage() {
  const [viewer, cookieStore] = await Promise.all([getViewer(), cookies()])
  const hasRecoverySession =
    Boolean(viewer) && cookieStore.get(RECOVERY_COOKIE)?.value === '1'

  return (
    <AuthShell
      kicker="Password help"
      title={
        <>
          Choose a new <em className="italic text-accent">password.</em>
        </>
      }
      description="Pick something you have not used here before. Your code already confirmed it's you, so choose a new password and you are back in."
      highlights={RESET_HIGHLIGHTS}
      footer={
        <>
          Need a fresh code?{' '}
          <Link
            href="/forgot-password"
            className="inline-flex min-h-11 items-center font-semibold text-accent-strong underline-offset-4 hover:underline"
          >
            Request another
          </Link>
        </>
      }
    >
      {hasRecoverySession ? (
        <>
          <h2 className="font-display text-2xl font-medium tracking-[-0.02em]">New password</h2>
          <p className="mt-1.5 text-sm leading-6 text-muted">
            Enter and confirm your new password below.
          </p>
          <div className="mt-5">
            <ResetPasswordForm />
          </div>
        </>
      ) : (
        <div>
          <span className="grid size-12 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
            <KeyRound className="size-5" aria-hidden />
          </span>
          <h2 className="mt-4 font-display text-2xl font-medium tracking-[-0.02em]">
            This reset session expired
          </h2>
          <p className="mt-2 text-sm leading-7 text-muted">
            Reset codes only work once, and only right after we email them. Request a new code and
            we&rsquo;ll email it straight away.
            {viewer
              ? ' You are signed in, but this page needs a verified reset code before you can change your password.'
              : ''}
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/forgot-password"
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-colors hover:bg-dawn"
            >
              Request a new code
            </Link>
            <Link
              href={viewer ? roleHomePath(viewer.role) : '/login'}
              className="inline-flex min-h-12 items-center justify-center rounded-full border border-foreground/25 px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
            >
              {viewer ? 'Back to dashboard' : 'Back to sign in'}
            </Link>
          </div>
        </div>
      )}
    </AuthShell>
  )
}
