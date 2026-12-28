import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { KeyRound } from 'lucide-react'
import { emailSchema } from '@roomi/shared'

import { AuthShell } from '@/components/auth/auth-shell'
import { VerifyResetCodeForm } from '@/components/auth/verify-reset-code-form'
import { PASSWORD_RESET_EMAIL_COOKIE } from '@/lib/auth/constants'

export const metadata: Metadata = {
  title: 'Enter your reset code',
  description: 'Type the one-time code we emailed you to choose a new Roomi password.',
}

export const dynamic = 'force-dynamic'

export default async function VerifyResetCodePage() {
  const cookieStore = await cookies()
  const parsed = emailSchema.safeParse(cookieStore.get(PASSWORD_RESET_EMAIL_COOKIE)?.value ?? '')
  if (!parsed.success) redirect('/forgot-password')
  const email = parsed.data

  return (
    <AuthShell
      kicker="Password help"
      title={
        <>
          Check your <em className="italic text-accent">inbox.</em>
        </>
      }
      description={
        <>
          We sent a one-time code to{' '}
          <strong className="font-semibold text-foreground">{email}</strong>. Enter it below and
          you&rsquo;ll choose a new password on the next screen.
        </>
      }
      highlights={[
        'Type the code from the email — numbers only',
        'The code works once and expires after a short while',
        'Nothing yet? Check spam, then resend the code',
      ]}
      footer={
        <>
          Wrong email?{' '}
          <Link
            href="/forgot-password"
            className="inline-flex min-h-11 items-center font-semibold text-accent-strong underline-offset-4 hover:underline"
          >
            Use a different email
          </Link>
          <span aria-hidden> · </span>
          <Link
            href="/login"
            className="inline-flex min-h-11 items-center text-muted underline-offset-4 hover:text-foreground hover:underline"
          >
            Back to sign in
          </Link>
        </>
      }
    >
      <span className="grid size-12 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
        <KeyRound className="size-5" aria-hidden />
      </span>
      <h2 className="mt-4 font-display text-2xl font-medium tracking-[-0.02em]">
        Enter your one-time code
      </h2>
      <p className="mt-2 text-sm leading-7 text-muted">
        We emailed a short code to{' '}
        <strong className="font-semibold text-foreground">{email}</strong>. It expires soon, so
        use it right away.
      </p>

      <div className="mt-5">
        <VerifyResetCodeForm email={email} />
      </div>
    </AuthShell>
  )
}
