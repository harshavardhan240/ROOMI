import type { Metadata } from 'next'
import Link from 'next/link'
import { MailCheck } from 'lucide-react'
import { emailSchema } from '@roomi/shared'

import { AuthShell } from '@/components/auth/auth-shell'
import { ResendVerificationForm } from '@/components/auth/resend-verification-form'
import { firstParam } from '@/lib/search-params'

export const metadata: Metadata = {
  title: 'Verify your email',
  description: 'Confirm your email address to finish setting up your Roomi account.',
}

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const rawEmail = firstParam(params.email) ?? ''
  const parsed = emailSchema.safeParse(rawEmail)
  const email = parsed.success ? parsed.data : ''

  return (
    <AuthShell
      kicker="One last step"
      title={
        <>
          Check your <em className="italic text-accent">inbox.</em>
        </>
      }
      description="Verifying your email keeps your account safe and makes sure owners can reach you about a room."
      highlights={[
        'Open the link on this device to finish verifying',
        'The link is single-use and expires after a while',
        'Nothing yet? Resend it from this page',
      ]}
      footer={
        <>
          Already verified?{' '}
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center font-semibold text-accent-strong underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
          <span aria-hidden> · </span>
          <Link
            href="/signup"
            className="inline-flex min-h-11 items-center text-muted underline-offset-4 hover:text-foreground hover:underline"
          >
            Use a different email
          </Link>
        </>
      }
    >
      <span className="grid size-12 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
        <MailCheck className="size-5" aria-hidden />
      </span>
      <h2 className="mt-4 font-display text-2xl font-medium tracking-[-0.02em]">
        Verify your email
      </h2>
      <p className="mt-2 text-sm leading-7 text-muted">
        We sent a verification link to{' '}
        <strong className="font-semibold text-foreground">{email || 'your email address'}</strong>.
        Open it to finish creating your Roomi account.
      </p>

      <div className="mt-6 border-t border-foreground/10 pt-5">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
          Didn’t get the email?
        </p>
        <p className="mt-2 text-sm leading-6 text-muted">
          Resend the link below, or check your spam folder if it still has not arrived.
        </p>
        <div className="mt-4">
          <ResendVerificationForm defaultEmail={email} />
        </div>
      </div>
    </AuthShell>
  )
}
