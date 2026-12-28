import type { Metadata } from 'next'
import Link from 'next/link'
import { emailSchema } from '@roomi/shared'

import { AuthShell } from '@/components/auth/auth-shell'
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form'
import { firstParam } from '@/lib/search-params'

export const metadata: Metadata = {
  title: 'Forgot password',
  description: 'Get a one-time code by email to change your Roomi password.',
}

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const rawEmail = firstParam(params.email) ?? ''
  const parsed = emailSchema.safeParse(rawEmail)

  return (
    <AuthShell
      kicker="Password help"
      title={
        <>
          Forgot your <em className="italic text-accent">password?</em>
        </>
      }
      description="Enter your account email and we'll send you a one-time code. Type that code on the next screen to choose a new password."
      highlights={[
        'We email a one-time code — no link to hunt for',
        'The code works once and expires after a short while',
        'Check spam if the email has not arrived in a minute',
      ]}
      footer={
        <>
          Remembered it?{' '}
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center font-semibold text-accent-strong underline-offset-4 hover:underline"
          >
            Back to sign in
          </Link>
        </>
      }
    >
      <h2 className="font-display text-2xl font-medium tracking-[-0.02em]">Reset your password</h2>
      <p className="mt-1.5 text-sm leading-6 text-muted">
        Enter the email on your Roomi account. We&rsquo;ll send a one-time code to confirm it&rsquo;s
        you.
      </p>
      <div className="mt-5">
        <ForgotPasswordForm defaultEmail={parsed.success ? parsed.data : ''} />
      </div>
    </AuthShell>
  )
}
