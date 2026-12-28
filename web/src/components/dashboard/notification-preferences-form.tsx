'use client'

import { useActionState } from 'react'
import { BellRing } from 'lucide-react'
import {
  NOTIFICATION_PREFERENCE_OPTIONS,
  type NotificationPreferences,
} from '@roomi/shared/constants'

import { updateNotificationPreferencesAction } from '@/actions/profile'
import { SubmitButton } from '@/components/dashboard/form-controls'
import { FormMessage } from '@/components/ui/form-message'
import { initialActionState } from '@/lib/action-state'

export function NotificationPreferencesForm({
  preferences,
}: {
  preferences: NotificationPreferences
}) {
  const [state, formAction] = useActionState(
    updateNotificationPreferencesAction,
    initialActionState,
  )

  return (
    <form action={formAction} className="space-y-4">
      {state.status === 'error' && state.message ? (
        <FormMessage>{state.message}</FormMessage>
      ) : null}
      {state.status === 'success' && state.message ? (
        <FormMessage tone="success">{state.message}</FormMessage>
      ) : null}

      <fieldset className="space-y-2.5">
        <legend className="sr-only">Notification preferences</legend>
        {NOTIFICATION_PREFERENCE_OPTIONS.map((option) => (
          <label
            key={option.key}
            className="flex cursor-pointer items-start gap-3 rounded-2xl border border-foreground/10 bg-background/40 p-4 transition-colors hover:border-foreground/20"
          >
            <input
              type="checkbox"
              name={option.key}
              defaultChecked={preferences[option.key]}
              className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]"
            />
            <span>
              <span className="block text-sm font-medium text-foreground/95">
                {option.label}
              </span>
              <span className="mt-0.5 block text-xs leading-5 text-muted">
                {option.description}
              </span>
            </span>
          </label>
        ))}
      </fieldset>

      <SubmitButton variant="secondary">
        <BellRing className="size-3.5" aria-hidden />
        Save notification preferences
      </SubmitButton>
    </form>
  )
}
