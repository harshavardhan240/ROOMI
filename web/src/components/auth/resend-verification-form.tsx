'use client'

import { useActionState } from 'react'

import { resendVerificationAction } from '@/actions/auth'
import { TurnstileField } from '@/components/auth/turnstile-field'
import { FormField } from '@/components/ui/form-field'
import { FormMessage } from '@/components/ui/form-message'
import { initialAuthFormState } from '@/lib/auth/types'

export function ResendVerificationForm({ defaultEmail = '' }: { defaultEmail?: string }) {
  const [state, formAction, pending] = useActionState(
    resendVerificationAction,
    initialAuthFormState,
  )

  return (
    <form action={formAction} className="space-y-4">
      {state.status === 'success' && state.message ? (
        <FormMessage tone="success">{state.message}</FormMessage>
      ) : null}
      {state.status === 'error' && state.message ? (
        <FormMessage>{state.message}</FormMessage>
      ) : null}

      <FormField
        id="resend-email"
        name="email"
        type="email"
        label="Email"
        autoComplete="email"
        inputMode="email"
        required
        placeholder="you@example.com"
        defaultValue={state.values?.email ?? defaultEmail}
        error={state.fieldErrors?.email}
      />

      <TurnstileField resetOn={state} />

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-full border border-foreground/25 px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? 'Sending a new link…' : 'Resend verification email'}
      </button>
    </form>
  )
}
