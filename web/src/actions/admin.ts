'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { requireRole } from '@/lib/auth/session'
import { serverEnv } from '@/lib/env/server'
import { LISTINGS_CACHE_TAG } from '@/lib/listings-filters'
import { createAdminClient } from '@/lib/supabase/admin'

const decisionSchema = z
  .object({
    listingId: z.string().uuid(),
    decision: z.enum(['approve', 'reject']),
    reason: z.string().trim().max(1000).default(''),
  })
  .refine((value) => value.decision === 'approve' || value.reason.length >= 5, {
    message: 'Give the owner a clear rejection reason (at least 5 characters).',
    path: ['reason'],
  })

function redirectWith(path: string, key: 'notice' | 'error', code: string): never {
  redirect(`${path}?${key}=${encodeURIComponent(code)}`)
}

function assertAdminEnv() {
  return Boolean(serverEnv.supabaseUrl && serverEnv.supabaseServiceRoleKey)
}

export async function moderateListingAction(formData: FormData) {
  const { viewer } = await requireRole('admin', '/admin/listings')
  const parsed = decisionSchema.safeParse({
    listingId: String(formData.get('listingId') ?? ''),
    decision: String(formData.get('decision') ?? ''),
    reason: String(formData.get('reason') ?? ''),
  })

  const returnTo = String(formData.get('returnTo') ?? '/admin/listings')
  const safeReturn = returnTo.startsWith('/admin') ? returnTo : '/admin/listings'

  if (!parsed.success) {
    const separator = safeReturn.includes('?') ? '&' : '?'
    redirect(`${safeReturn}${separator}error=reason`)
  }
  if (!assertAdminEnv()) redirectWith('/admin/listings', 'error', 'config')

  const admin = createAdminClient()
  const { data: listing, error: readError } = await admin
    .from('listings')
    .select('id, title, owner_id, status')
    .eq('id', parsed.data.listingId)
    .maybeSingle<{ id: string; title: string; owner_id: string; status: string }>()

  if (readError || !listing) redirectWith('/admin/listings', 'error', 'not-found')

  const approved = parsed.data.decision === 'approve'
  const { error: updateError } = await admin
    .from('listings')
    .update(
      approved
        ? { status: 'approved', rejection_reason: null }
        : { status: 'rejected', rejection_reason: parsed.data.reason },
    )
    .eq('id', listing.id)

  if (updateError) {
    console.error('[admin] listing moderation failed:', updateError.code)
    redirectWith('/admin/listings', 'error', 'moderation')
  }

  await admin.from('notifications').insert({
    user_id: listing.owner_id,
    type: approved ? 'listing_approved' : 'listing_rejected',
    title: approved ? 'Listing approved' : 'Listing needs changes',
    body: approved
      ? `${listing.title} is now live for students to discover.`
      : `${listing.title} was not approved: ${parsed.data.reason}`,
    link: approved ? '/owner/listings' : `/owner/listings/${listing.id}`,
  })

  await admin.from('admin_audit_log').insert({
    admin_id: viewer.id,
    action: approved ? 'listing_approved' : 'listing_rejected',
    entity_type: 'listing',
    entity_id: listing.id,
    metadata: approved ? {} : { reason: parsed.data.reason },
  })

  revalidatePath('/', 'layout')
  updateTag(LISTINGS_CACHE_TAG)
  const separator = safeReturn.includes('?') ? '&' : '?'
  redirect(`${safeReturn}${separator}notice=${approved ? 'approved' : 'rejected'}`)
}

export async function resolveReportAction(formData: FormData) {
  const { viewer } = await requireRole('admin', '/admin/reports')
  const parsed = z
    .object({
      reportId: z.string().uuid(),
      status: z.enum(['reviewed', 'dismissed', 'actioned']),
    })
    .safeParse({
      reportId: String(formData.get('reportId') ?? ''),
      status: String(formData.get('status') ?? ''),
    })

  if (!parsed.success) redirectWith('/admin/reports', 'error', 'invalid')
  if (!assertAdminEnv()) redirectWith('/admin/reports', 'error', 'config')

  const admin = createAdminClient()
  const { data: report, error } = await admin
    .from('reports')
    .update({ status: parsed.data.status })
    .eq('id', parsed.data.reportId)
    .select('id, listing_id')
    .maybeSingle<{ id: string; listing_id: string }>()

  if (error || !report) redirectWith('/admin/reports', 'error', 'update')

  if (parsed.data.status === 'actioned') {
    await admin
      .from('listings')
      .update({ status: 'hidden' })
      .eq('id', report.listing_id)
      .neq('status', 'hidden')
  }

  await admin.from('admin_audit_log').insert({
    admin_id: viewer.id,
    action: `report_${parsed.data.status}`,
    entity_type: 'report',
    entity_id: report.id,
    metadata: { listing_id: report.listing_id },
  })

  revalidatePath('/', 'layout')
  updateTag(LISTINGS_CACHE_TAG)
  redirectWith('/admin/reports', 'notice', 'report-updated')
}

export async function resolveSupportRequestAction(formData: FormData) {
  const { viewer } = await requireRole('admin', '/admin')
  const parsed = z
    .object({
      requestId: z.string().uuid(),
      resolution: z.enum(['resolved', 'open']),
    })
    .safeParse({
      requestId: String(formData.get('requestId') ?? ''),
      resolution: String(formData.get('resolution') ?? ''),
    })

  if (!parsed.success) redirectWith('/admin', 'error', 'invalid')
  if (!assertAdminEnv()) redirectWith('/admin', 'error', 'config')

  const admin = createAdminClient()
  const { data: request, error } = await admin
    .from('support_requests')
    .select('id, user_id, topic')
    .eq('id', parsed.data.requestId)
    .maybeSingle<{ id: string; user_id: string; topic: string }>()

  if (error || !request) redirectWith('/admin', 'error', 'not-found')

  const { error: updateError } = await admin
    .from('support_requests')
    .update({ status: parsed.data.resolution })
    .eq('id', request.id)

  if (updateError) redirectWith('/admin', 'error', 'update')

  if (parsed.data.resolution === 'resolved' && request.topic === 'verification') {
    await admin
      .from('profiles')
      .update({ id_verification_status: 'verified' })
      .eq('id', request.user_id)
      .neq('id_verification_status', 'verified')
  }

  await admin.from('admin_audit_log').insert({
    admin_id: viewer.id,
    action: `support_${parsed.data.resolution}`,
    entity_type: 'support_request',
    entity_id: request.id,
    metadata: { topic: request.topic },
  })

  revalidatePath('/', 'layout')
  redirectWith('/admin', 'notice', 'support-updated')
}
