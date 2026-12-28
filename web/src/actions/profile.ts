'use server'

import { revalidatePath } from 'next/cache'
import { notificationPreferencesSchema } from '@roomi/shared'

import { formBoolean, type ActionState } from '@/lib/action-state'
import { requireUser } from '@/lib/auth/session'

export async function updateNotificationPreferencesAction(
  _previous: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase, user } = await requireUser('/dashboard')
  const parsed = notificationPreferencesSchema.safeParse({
    matches: formBoolean(formData, 'matches'),
    enquiries: formBoolean(formData, 'enquiries'),
    updates: formBoolean(formData, 'updates'),
  })
  if (!parsed.success) {
    return { status: 'error', message: 'Those preferences could not be saved.' }
  }

  const { error } = await supabase
    .from('profiles')
    .update({ notification_preferences: parsed.data })
    .eq('id', user.id)

  if (error) {
    console.error('[profile] notification preferences update failed:', error.code)
    return { status: 'error', message: 'We could not save your preferences. Please try again.' }
  }

  revalidatePath('/', 'layout')
  return { status: 'success', message: 'Notification preferences saved.', submittedAt: Date.now() }
}
