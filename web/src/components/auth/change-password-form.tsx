'use client'

import { useActionState } from 'react'

import { changePasswordAction } from '@/actions/auth'
import { FormMessage } from '@/components/ui/form-message'
import { PasswordField } from '@/components/ui/password-field'
import { initialAuthFormState } from '@/lib/auth/types'

export function ChangePasswordForm({
  hasEmailIdentity,
  idPrefix = 'profile-password',
}: {
  hasEmailIdentity: boolean
  idPrefix?: string
}) {
  const [state, formAction, pending] = useActionState(changePasswordAction, initialAuthFormState)

  return (
    <form action={formAction} className="space-y-4">
      {state.status === 'error' && state.message ? (
        <FormMessage>{state.message}</FormMessage>
      ) : null}
      {state.status === 'success' && state.message ? (
        <FormMessage tone="success">{state.message}</FormMessage>
      ) : null}

      {hasEmailIdentity ? (
        <PasswordField
          id={`${idPrefix}-current`}
          name="currentPassword"
          label="Current password"
          autoComplete="current-password"
          required
          maxLength={72}
          placeholder="Your current password"
          error={state.fieldErrors?.currentPassword}
        />
      ) : null}

      <PasswordField
        id={`${idPrefix}-new`}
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
        id={`${idPrefix}-confirm`}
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
        className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground shadow-[0_18px_44px_-22px_rgba(232,117,87,0.85)] transition-colors hover:bg-dawn disabled:cursor-not-allowed disabled:opacity-65 sm:w-auto"
      >
        {pending ? 'Updating password…' : 'Update password'}
      </button>
    </form>
  )
}
