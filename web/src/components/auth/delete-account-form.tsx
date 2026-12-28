'use client'

import { useActionState, useState } from 'react'
import { Trash2 } from 'lucide-react'

import { deleteAccountAction } from '@/actions/auth'
import { FormField } from '@/components/ui/form-field'
import { FormMessage } from '@/components/ui/form-message'
import { initialAuthFormState } from '@/lib/auth/types'

export function DeleteAccountForm() {
  const [state, formAction, pending] = useActionState(deleteAccountAction, initialAuthFormState)
  const [confirmation, setConfirmation] = useState('')
  const canDelete = confirmation.trim() === 'DELETE'

  return (
    <form action={formAction} className="space-y-4">
      {state.status === 'error' && state.message ? (
        <FormMessage>{state.message}</FormMessage>
      ) : null}

      <FormField
        id="delete-confirmation"
        name="confirmation"
        type="text"
        label="Type DELETE to confirm"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder="DELETE"
        value={confirmation}
        onChange={(event) => setConfirmation(event.target.value)}
        error={state.fieldErrors?.confirmation}
        hint="This cannot be undone. The button unlocks once you type DELETE exactly."
      />

      <button
        type="submit"
        disabled={pending || !canDelete}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-danger/50 bg-danger/10 px-6 py-3 text-sm font-semibold text-danger transition-colors hover:border-danger hover:bg-danger/20 disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
      >
        <Trash2 className="size-4" aria-hidden />
        {pending ? 'Deleting your account…' : 'Delete my account'}
      </button>
    </form>
  )
}
