'use client'

import { useActionState } from 'react'

import { forgotPasswordAction } from '@/actions/auth'
import { TurnstileField } from '@/components/auth/turnstile-field'
import { FormField } from '@/components/ui/form-field'
import { FormMessage } from '@/components/ui/form-message'
import { initialAuthFormState } from '@/lib/auth/types'

export function ForgotPasswordForm({
  defaultEmail = '',
  idPrefix = 'forgot',
  submitLabel = 'Send code',
}: {
  defaultEmail?: string
  idPrefix?: string
  submitLabel?: string
}) {
  const [state, formAction, pending] = useActionState(forgotPasswordAction, initialAuthFormState)

  return (
    <form action={formAction} className="space-y-4">
      {state.status === 'error' && state.message ? (
        <FormMessage>{state.message}</FormMessage>
      ) : null}

      <FormField
        id={`${idPrefix}-email`}
        name="email"
        type="email"
        label="Email"
        autoComplete="email"
        inputMode="email"
        required
        placeholder="you@example.com"
        hint="We'll email you a one-time code to confirm it's you."
        defaultValue={state.values?.email ?? defaultEmail}
        error={state.fieldErrors?.email}
      />

      <TurnstileField resetOn={state} />

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground shadow-[0_18px_44px_-22px_rgba(232,117,87,0.85)] transition-colors hover:bg-dawn disabled:cursor-not-allowed disabled:opacity-65"
      >
        {pending ? 'Sending code…' : submitLabel}
      </button>
    </form>
  )
}
