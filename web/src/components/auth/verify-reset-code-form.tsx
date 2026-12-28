'use client'

import { useActionState } from 'react'
import { RotateCcw } from 'lucide-react'

import { forgotPasswordAction, verifyResetCodeAction } from '@/actions/auth'
import { TurnstileField } from '@/components/auth/turnstile-field'
import { FormField } from '@/components/ui/form-field'
import { FormMessage } from '@/components/ui/form-message'
import { initialAuthFormState } from '@/lib/auth/types'

export function VerifyResetCodeForm({ email }: { email: string }) {
  const [state, formAction, pending] = useActionState(
    verifyResetCodeAction,
    initialAuthFormState,
  )

  return (
    <div className="space-y-4">
      <form action={formAction} className="space-y-4">
        {state.status === 'error' && state.message ? (
          <FormMessage>{state.message}</FormMessage>
        ) : null}

        <FormField
          id="reset-code"
          name="code"
          type="text"
          label="One-time code"
          autoComplete="one-time-code"
          inputMode="numeric"
          pattern="[0-9\s-]*"
          maxLength={12}
          required
          autoFocus
          placeholder="Code from your email"
          hint="Numbers only. Spaces and dashes are fine."
          className="text-center text-base font-semibold tracking-[0.3em] placeholder:font-normal placeholder:tracking-normal"
          defaultValue={state.values?.code ?? ''}
          error={state.fieldErrors?.code}
        />

        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground shadow-[0_18px_44px_-22px_rgba(232,117,87,0.85)] transition-colors hover:bg-dawn disabled:cursor-not-allowed disabled:opacity-65"
        >
          {pending ? 'Checking code…' : 'Verify code'}
        </button>
      </form>

      <div className="border-t border-foreground/10 pt-4">
        <ResendResetCodeForm email={email} />
      </div>
    </div>
  )
}

function ResendResetCodeForm({ email }: { email: string }) {
  const [state, formAction, pending] = useActionState(forgotPasswordAction, initialAuthFormState)

  return (
    <form action={formAction}>
      <input type="hidden" name="email" value={email} />
      {state.status === 'error' && state.message ? (
        <div className="mb-3">
          <FormMessage>{state.message}</FormMessage>
        </div>
      ) : null}
      <TurnstileField resetOn={state} className="mb-3" />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-11 items-center gap-2 rounded-full px-2 text-sm font-semibold text-accent-strong underline-offset-4 transition-colors hover:text-foreground hover:underline disabled:cursor-not-allowed disabled:opacity-60"
      >
        <RotateCcw className="size-3.5" aria-hidden />
        {pending ? 'Sending a new code…' : 'Resend code'}
      </button>
    </form>
  )
}
