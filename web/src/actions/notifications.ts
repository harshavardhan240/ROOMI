'use server'

import { revalidatePath } from 'next/cache'

import { requireUser } from '@/lib/auth/session'

export async function markAllNotificationsReadAction() {
  const { supabase, user } = await requireUser('/dashboard')

  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', user.id)
    .eq('is_read', false)

  if (error) {
    console.error('[notifications] mark all read failed:', error.code)
  }

  revalidatePath('/', 'layout')
}
