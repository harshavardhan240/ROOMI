'use client'

import { useActionState } from 'react'
import Link from 'next/link'

import { loginAction } from '@/actions/auth'
import { FormField } from '@/components/ui/form-field'
import { FormMessage } from '@/components/ui/form-message'
import { PasswordField } from '@/components/ui/password-field'
import { initialAuthFormState } from '@/lib/auth/types'

export function LoginForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState(loginAction, initialAuthFormState)
  const email = state.values?.email ?? ''

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="next" value={next} />

      {state.status === 'error' && state.message ? (
        <FormMessage>
          {state.message}
          {state.verifyEmail ? (
            <>
              {' '}
              <Link
                href={`/verify-email?email=${encodeURIComponent(state.verifyEmail)}`}
                className="inline-flex min-h-6 items-center font-semibold underline underline-offset-4 hover:text-foreground"
              >
                Resend the link
              </Link>
            </>
          ) : null}
        </FormMessage>
      ) : null}

      <FormField
        id="login-email"
        name="email"
        type="email"
        label="Email"
        autoComplete="email"
        inputMode="email"
        required
        placeholder="you@example.com"
        defaultValue={email}
        error={state.fieldErrors?.email}
      />

      <PasswordField
        id="login-password"
        name="password"
        label="Password"
        autoComplete="current-password"
        required
        placeholder="Your password"
        error={state.fieldErrors?.password}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <Link
          href={email ? `/forgot-password?email=${encodeURIComponent(email)}` : '/forgot-password'}
          className="inline-flex min-h-11 items-center text-xs font-medium text-muted underline-offset-4 transition-colors hover:text-accent-strong hover:underline"
        >
          Forgot password?
        </Link>
      </div>

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground shadow-[0_18px_44px_-22px_rgba(232,117,87,0.85)] transition-colors hover:bg-dawn disabled:cursor-not-allowed disabled:opacity-65"
      >
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  )
}
