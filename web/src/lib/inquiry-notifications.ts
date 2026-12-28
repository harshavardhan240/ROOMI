import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { publicEnv } from '@/lib/env'
import { hasSupabaseAdminEnv, serverEnv } from '@/lib/env/server'

interface NewInquiryNotification {
  ownerId: string
  listingId: string
  listingTitle: string
  listingArea: string
  studentName: string
}

function firstName(value: string) {
  const name = value.trim().split(/\s+/)[0]
  return name || 'A student'
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * Best-effort owner notification for a new async inquiry:
 * 1. In-app notification row via the server-only service client
 *    (`notifications` has no authenticated INSERT grant).
 * 2. Email through Resend when RESEND_API_KEY is configured; otherwise logs a
 *    clear TODO stub so wiring an email provider later is a one-file change.
 *
 * Failures never roll back or fail the student's inquiry.
 */
export async function notifyOwnerOfNewInquiry({
  ownerId,
  listingId,
  listingTitle,
  listingArea,
  studentName,
}: NewInquiryNotification) {
  const student = firstName(studentName)
  const body = `${student} is interested in ${listingTitle}${listingArea ? ` in ${listingArea}` : ''}. Open your inquiries to read the message.`

  let admin: SupabaseClient | null = null

  if (!hasSupabaseAdminEnv) {
    console.info(
      '[inquiry] In-app notification skipped: SUPABASE_SERVICE_ROLE_KEY is not configured. TODO: notify owner.',
      { ownerId, listingId },
    )
  } else {
    try {
      const { createAdminClient } = await import('@/lib/supabase/admin')
      admin = createAdminClient()
      const { error } = await admin.from('notifications').insert({
        user_id: ownerId,
        type: 'new_message',
        title: 'New student inquiry',
        body,
        link: '/owner/inquiries',
      })
      if (error) {
        console.error('[inquiry] owner notification insert failed:', error.code ?? error.message)
      }
    } catch (error) {
      console.error('[inquiry] owner notification failed:', error)
    }
  }

  if (!serverEnv.resendApiKey) {
    // TODO(email): send the owner a new-inquiry email once an email provider is wired.
    console.info(
      '[inquiry] Email notification skipped: RESEND_API_KEY is not configured. TODO: email owner about new inquiry.',
      { ownerId, listingId },
    )
    return
  }

  if (!admin) return

  try {
    const { data: ownerResult, error: ownerError } = await admin.auth.admin.getUserById(ownerId)
    const ownerEmail = ownerResult?.user?.email
    if (ownerError || !ownerEmail) {
      console.info('[inquiry] Email notification skipped: owner email unavailable.', {
        ownerId,
      })
      return
    }

    const inboxUrl = `${publicEnv.siteUrl.replace(/\/+$/, '')}/owner/inquiries`
    const subject = `New inquiry for ${listingTitle}`
    const text = `${student} sent an inquiry on Roomi about ${listingTitle}${listingArea ? ` in ${listingArea}` : ''}.\n\nOpen your dashboard to read the message: ${inboxUrl}`
    const html = `<p>${escapeHtml(student)} sent an inquiry on Roomi about <strong>${escapeHtml(listingTitle)}</strong>${listingArea ? ` in ${escapeHtml(listingArea)}` : ''}.</p><p>Open your <a href="${escapeHtml(inboxUrl)}">Roomi dashboard</a> to read the message and update its status.</p>`

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serverEnv.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: serverEnv.emailFrom,
        to: [ownerEmail],
        subject,
        text,
        html,
      }),
    })

    if (!response.ok) {
      console.error('[inquiry] Resend email failed:', response.status)
    }
  } catch (error) {
    console.error('[inquiry] Resend email request failed:', error)
  }
}
