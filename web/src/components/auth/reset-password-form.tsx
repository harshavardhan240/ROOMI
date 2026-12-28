'use client'

import { useActionState } from 'react'

import { resetPasswordAction } from '@/actions/auth'
import { FormMessage } from '@/components/ui/form-message'
import { PasswordField } from '@/components/ui/password-field'
import { initialAuthFormState } from '@/lib/auth/types'

export function ResetPasswordForm() {
  const [state, formAction, pending] = useActionState(resetPasswordAction, initialAuthFormState)

  return (
    <form action={formAction} className="space-y-4">
      {state.status === 'error' && state.message ? (
        <FormMessage>{state.message}</FormMessage>
      ) : null}

      <PasswordField
        id="reset-password"
        name="password"
        label="New password"
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={72}
        placeholder="At least 8 characters with a number"
        hint="Use 8 or more characters, including a letter and a number."
        error={state.fieldErrors?.password}
      />

      <PasswordField
        id="reset-confirm"
        name="confirmPassword"
        label="Confirm new password"
        autoComplete="new-password"
        required
        minLength={8}
        maxLength={72}
        placeholder="Type it again"
        error={state.fieldErrors?.confirmPassword}
      />

      <button
        type="submit"
        disabled={pending}
        className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground shadow-[0_18px_44px_-22px_rgba(232,117,87,0.85)] transition-colors hover:bg-dawn disabled:cursor-not-allowed disabled:opacity-65"
      >
        {pending ? 'Updating password…' : 'Update password'}
      </button>
    </form>
  )
}
