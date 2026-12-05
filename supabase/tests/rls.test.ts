import { existsSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

if (existsSync('web/.env.local')) process.loadEnvFile('web/.env.local')

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !anonKey || !serviceKey) {
  throw new Error(
    'RLS tests need NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY in web/.env.local.',
  )
}

const admin = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const anon = createClient(supabaseUrl, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const runId = randomUUID().slice(0, 8)
const password = `RoomiTest!${runId}Aa9`

let owner: SupabaseClient
let studentB: SupabaseClient
let studentC: SupabaseClient
let adminUser: SupabaseClient

let ownerId: string
let studentBId: string
let studentCId: string
let adminId: string
let collegeId: string

let approvedId: string
let draftId: string
let reportListingId: string
let conversationId: string
let ownerMessageId: string
let paymentId: string

const createdUserIds: string[] = []
const createdListingIds: string[] = []

async function createUser(label: string, role: 'student' | 'owner' | 'admin') {
  const email = `rls-${label}-${runId}@roomi.test`

  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: `RLS ${label}` },
  })

  if (error) throw error
  createdUserIds.push(data.user.id)

  if (role !== 'student') {
    const { error: roleError } = await admin
      .from('profiles')
      .update({ role })
      .eq('id', data.user.id)

    if (roleError) throw roleError
  }

  const client = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  const { error: signInError } = await client.auth.signInWithPassword({ email, password })
  if (signInError) throw signInError

  return { id: data.user.id, client }
}

async function createListing(listingOwnerId: string, status: 'approved' | 'draft', label: string) {
  const { data, error } = await admin
    .from('listings')
    .insert({
      owner_id: listingOwnerId,
      college_id: collegeId,
      title: `[TEST] ${label} ${runId}`,
      description: 'Automated RLS test listing. Safe to delete.',
      type: 'PG',
      gender: 'Mixed',
      address: 'Test address, Ramapuram',
      area: 'Ramapuram',
      latitude: 13.0331,
      longitude: 80.1789,
      monthly_rent: 9000,
      deposit: 18000,
      occupancy: ['Single'],
      status,
      is_available: true,
      is_verified: false,
      is_demo: true,
    })
    .select('id, status')
    .single()

  if (error) throw error
  createdListingIds.push(data.id)
  return data.id
}

beforeAll(async () => {
  const { data: college, error: collegeError } = await admin
    .from('colleges')
    .select('id')
    .eq('is_active', true)
    .limit(1)
    .single()

  if (collegeError) throw collegeError
  collegeId = college.id

  const ownerAccount = await createUser('owner', 'owner')
  const studentBAccount = await createUser('student-b', 'student')
  const studentCAccount = await createUser('student-c', 'student')
  const adminAccount = await createUser('admin', 'admin')

  ownerId = ownerAccount.id
  studentBId = studentBAccount.id
  studentCId = studentCAccount.id
  adminId = adminAccount.id

  owner = ownerAccount.client
  studentB = studentBAccount.client
  studentC = studentCAccount.client
  adminUser = adminAccount.client

  approvedId = await createListing(ownerId, 'approved', 'approved listing')
  draftId = await createListing(ownerId, 'draft', 'draft listing')
  reportListingId = await createListing(ownerId, 'approved', 'reported listing')
}, 60_000)

afterAll(async () => {
  // Deleting a user cascades through profiles, listings, messages, payments,
  // reports and listing_events. Delete the disposable test accounts last.
  for (const id of createdUserIds.reverse()) {
    const { error } = await admin.auth.admin.deleteUser(id)
    if (error) console.warn(`[rls] cleanup failed for ${id}: ${error.message}`)
  }
}, 60_000)

describe('RLS and API security', () => {
  it('keeps profiles private and blocks role escalation', async () => {
    const otherProfile = await studentB.from('profiles').select('id, phone').eq('id', ownerId)

    expect(otherProfile.error).toBeNull()
    expect(otherProfile.data).toHaveLength(0)

    const ownProfile = await studentB.from('profiles').select('id, phone').eq('id', studentBId)

    expect(ownProfile.error).toBeNull()
    expect(ownProfile.data).toHaveLength(1)

    const escalate = await studentB
      .from('profiles')
      .update({ role: 'admin' })
      .eq('id', studentBId)
      .select()

    expect(escalate.error).not.toBeNull()

    const roleAfter = await admin.from('profiles').select('role').eq('id', studentBId).single()
    expect(roleAfter.data?.role).toBe('student')

    const crossUpdate = await studentB
      .from('profiles')
      .update({ full_name: 'Hacked' })
      .eq('id', ownerId)
      .select()

    expect(crossUpdate.error === null ? crossUpdate.data : []).toHaveLength(0)

    const ownUpdate = await studentB
      .from('profiles')
      .update({ full_name: 'Student B Updated' })
      .eq('id', studentBId)
      .select('full_name')
      .single()

    expect(ownUpdate.error).toBeNull()
    expect(ownUpdate.data?.full_name).toBe('Student B Updated')
  })

  it('exposes only the safe public profile columns', async () => {
    const { data, error } = await anon.from('public_profiles').select('*')

    expect(error).toBeNull()
    expect(data!.length).toBeGreaterThanOrEqual(4)

    for (const row of data!) {
      expect(row).not.toHaveProperty('phone')
      expect(row).not.toHaveProperty('college_id')
      expect(row).not.toHaveProperty('college_year')
    }

    const phone = await anon.from('public_profiles').select('phone')
    expect(phone.error).not.toBeNull()

    const rawProfiles = await anon.from('profiles').select('id')
    expect(rawProfiles.error).toBeNull()
    expect(rawProfiles.data).toHaveLength(0)
  })

  it('shows approved listings publicly and keeps drafts private', async () => {
    const publicApproved = await anon.from('listings').select('id, status').eq('id', approvedId)
    expect(publicApproved.data).toHaveLength(1)
    expect(publicApproved.data?.[0]?.status).toBe('approved')

    const publicDraft = await anon.from('listings').select('id').eq('id', draftId)
    expect(publicDraft.data).toHaveLength(0)

    const otherDraft = await studentB.from('listings').select('id').eq('id', draftId)
    expect(otherDraft.data).toHaveLength(0)

    const ownerDraft = await owner.from('listings').select('id').eq('id', draftId)
    expect(ownerDraft.data).toHaveLength(1)

    const crossUpdate = await studentB
      .from('listings')
      .update({ title: 'B hacked A' })
      .eq('id', draftId)
      .select()
    expect(crossUpdate.error === null ? crossUpdate.data : []).toHaveLength(0)

    const selfApprove = await owner
      .from('listings')
      .update({ status: 'approved' })
      .eq('id', draftId)
      .select()
    expect(selfApprove.error).not.toBeNull()

    const stillDraft = await admin.from('listings').select('status').eq('id', draftId).single()
    expect(stillDraft.data?.status).toBe('draft')
  })

  it('protects verification, view count and re-review on edit', async () => {
    const protectedUpdate = await owner
      .from('listings')
      .update({ is_verified: true, view_count: 999 })
      .eq('id', approvedId)
      .select('is_verified, view_count')
      .single()

    expect(protectedUpdate.error).toBeNull()
    expect(protectedUpdate.data?.is_verified).toBe(false)
    expect(protectedUpdate.data?.view_count).toBe(0)

    const edit = await owner
      .from('listings')
      .update({ title: `[TEST] Edited ${runId}` })
      .eq('id', approvedId)
      .select('id, status')
      .single()

    expect(edit.error).toBeNull()
    expect(edit.data?.status).toBe('pending')

    const reset = await admin.from('listings').update({ status: 'approved' }).eq('id', approvedId)
    expect(reset.error).toBeNull()
  })

  it('keeps saved listings private and rejects drafts or spoofed owners', async () => {
    const save = await studentB
      .from('saved_listings')
      .insert({ user_id: studentBId, listing_id: approvedId })
    expect(save.error).toBeNull()

    const ownRead = await studentB.from('saved_listings').select('*').eq('user_id', studentBId)
    expect(ownRead.data).toHaveLength(1)

    const otherRead = await studentC.from('saved_listings').select('*').eq('user_id', studentBId)
    expect(otherRead.error === null ? otherRead.data : []).toHaveLength(0)

    const otherDelete = await studentC
      .from('saved_listings')
      .delete()
      .eq('user_id', studentBId)
      .select()
    expect(otherDelete.error === null ? otherDelete.data : []).toHaveLength(0)

    const draftSave = await studentB
      .from('saved_listings')
      .insert({ user_id: studentBId, listing_id: draftId })
    expect(draftSave.error).not.toBeNull()

    const spoofedSave = await studentC
      .from('saved_listings')
      .insert({ user_id: studentBId, listing_id: approvedId })
    expect(spoofedSave.error).not.toBeNull()

    await studentB
      .from('saved_listings')
      .delete()
      .eq('user_id', studentBId)
      .eq('listing_id', approvedId)
  })

  it('keeps conversations and messages between their participants', async () => {
    const conversation = await studentB
      .from('conversations')
      .insert({
        listing_id: approvedId,
        student_id: studentBId,
        owner_id: ownerId,
      })
      .select('id')
      .single()

    expect(conversation.error).toBeNull()
    conversationId = conversation.data!.id

    const otherConversation = await studentC
      .from('conversations')
      .select('*')
      .eq('id', conversationId)
    expect(otherConversation.error === null ? otherConversation.data : []).toHaveLength(0)

    const otherMessages = await studentC
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
    expect(otherMessages.error === null ? otherMessages.data : []).toHaveLength(0)

    const intrusion = await studentC.from('messages').insert({
      conversation_id: conversationId,
      sender_id: studentCId,
      content: 'intrusion',
    })
    expect(intrusion.error).not.toBeNull()

    const studentMessage = await studentB
      .from('messages')
      .insert({
        conversation_id: conversationId,
        sender_id: studentBId,
        content: 'Hello owner',
      })
      .select('id')
      .single()
    expect(studentMessage.error).toBeNull()

    const ownerMessage = await owner
      .from('messages')
      .insert({
        conversation_id: conversationId,
        sender_id: ownerId,
        content: 'Hello student',
      })
      .select('id')
      .single()
    expect(ownerMessage.error).toBeNull()
    ownerMessageId = ownerMessage.data!.id

    const recipientRead = await studentB
      .from('messages')
      .update({ is_read: true })
      .eq('id', ownerMessageId)
      .select('is_read')
      .single()
    expect(recipientRead.error).toBeNull()
    expect(recipientRead.data?.is_read).toBe(true)

    const tamper = await studentB
      .from('messages')
      .update({ content: 'tampered' })
      .eq('id', ownerMessageId)
      .select()
    expect(tamper.error).not.toBeNull()

    const senderRead = await owner
      .from('messages')
      .update({ is_read: true })
      .eq('id', ownerMessageId)
      .select()
    expect(senderRead.error === null ? senderRead.data : []).toHaveLength(0)

    const adminRead = await adminUser
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
    expect(adminRead.data).toHaveLength(2)
  })

  it('restricts payments to their owner and the server', async () => {
    const payment = await admin
      .from('payments')
      .insert({
        owner_id: ownerId,
        listing_id: approvedId,
        razorpay_order_id: `order_${runId}`,
        razorpay_payment_id: `pay_${runId}`,
        amount_paise: 9900,
        status: 'paid',
        plan_type: 'featured_30',
      })
      .select('id')
      .single()

    expect(payment.error).toBeNull()
    paymentId = payment.data!.id

    const otherRead = await studentB.from('payments').select('*').eq('id', paymentId)
    expect(otherRead.error === null ? otherRead.data : []).toHaveLength(0)

    const ownerRead = await owner.from('payments').select('*').eq('id', paymentId)
    expect(ownerRead.data).toHaveLength(1)

    const clientInsert = await studentB.from('payments').insert({
      owner_id: studentBId,
      listing_id: approvedId,
      amount_paise: 100,
      status: 'paid',
      plan_type: 'featured_30',
    })
    expect(clientInsert.error).not.toBeNull()

    const clientUpdate = await studentB
      .from('payments')
      .update({ status: 'refunded' })
      .eq('id', paymentId)
      .select()
    expect(clientUpdate.error === null ? clientUpdate.data : []).toHaveLength(0)

    const adminRead = await adminUser.from('payments').select('*').eq('id', paymentId)
    expect(adminRead.data).toHaveLength(1)
  })

  it('hides a listing after three pending reports', async () => {
    const first = await studentB.from('reports').insert({
      listing_id: reportListingId,
      reported_by: studentBId,
      reason: 'fake_listing',
      description: 'Automated test report',
    })
    expect(first.error).toBeNull()

    const otherRead = await studentC.from('reports').select('*').eq('listing_id', reportListingId)
    expect(otherRead.error === null ? otherRead.data : []).toHaveLength(0)

    const adminRead = await adminUser.from('reports').select('*').eq('listing_id', reportListingId)
    expect(adminRead.data).toHaveLength(1)

    const second = await studentC.from('reports').insert({
      listing_id: reportListingId,
      reported_by: studentCId,
      reason: 'wrong_price',
    })
    expect(second.error).toBeNull()

    const third = await adminUser.from('reports').insert({
      listing_id: reportListingId,
      reported_by: adminId,
      reason: 'other',
      description: 'Third pending report',
    })
    expect(third.error).toBeNull()

    const hidden = await admin.from('listings').select('status').eq('id', reportListingId).single()
    expect(hidden.data?.status).toBe('hidden')

    const publicHidden = await anon.from('listings').select('id').eq('id', reportListingId)
    expect(publicHidden.data).toHaveLength(0)

    const ownReports = await studentB.from('reports').select('*').eq('listing_id', reportListingId)
    expect(ownReports.data).toHaveLength(1)
  })

  it('records analytics only through server-side RPCs', async () => {
    const directInsert = await studentB.from('listing_events').insert({
      listing_id: approvedId,
      user_id: studentBId,
      event_type: 'view',
    })
    expect(directInsert.error).not.toBeNull()

    const userRpc = await studentB.rpc('increment_view_count', {
      p_listing_id: approvedId,
    })
    expect(userRpc.error).not.toBeNull()

    const viewRpc = await admin.rpc('increment_view_count', {
      p_listing_id: approvedId,
      p_user_id: studentBId,
    })
    expect(viewRpc.error).toBeNull()

    const clickRpc = await admin.rpc('log_listing_event', {
      p_listing_id: approvedId,
      p_event_type: 'whatsapp_click',
      p_user_id: studentBId,
    })
    expect(clickRpc.error).toBeNull()

    const listingAfter = await admin
      .from('listings')
      .select('view_count')
      .eq('id', approvedId)
      .single()
    expect(listingAfter.data?.view_count).toBe(1)

    const ownerEvents = await owner
      .from('listing_events')
      .select('event_type')
      .eq('listing_id', approvedId)
    expect(ownerEvents.error).toBeNull()
    expect(ownerEvents.data!.length).toBeGreaterThanOrEqual(2)

    const otherEvents = await studentB
      .from('listing_events')
      .select('*')
      .eq('listing_id', approvedId)
    expect(otherEvents.error === null ? otherEvents.data : []).toHaveLength(0)

    const adminEvents = await adminUser
      .from('listing_events')
      .select('*')
      .eq('listing_id', approvedId)
    expect(adminEvents.data!.length).toBeGreaterThanOrEqual(2)
  })

  it('applies admin overrides and protects role changes', async () => {
    const adminDraft = await adminUser.from('listings').select('id').eq('id', draftId)
    expect(adminDraft.data).toHaveLength(1)

    const adminConversation = await adminUser
      .from('conversations')
      .select('id')
      .eq('id', conversationId)
    expect(adminConversation.data).toHaveLength(1)

    const userRoleCall = await studentB.rpc('set_user_role', {
      p_actor_id: studentBId,
      p_user_id: studentCId,
      p_new_role: 'owner',
    })
    expect(userRoleCall.error).not.toBeNull()

    const nonAdminActor = await admin.rpc('set_user_role', {
      p_actor_id: studentBId,
      p_user_id: studentCId,
      p_new_role: 'owner',
    })
    expect(nonAdminActor.error).not.toBeNull()

    const promote = await admin.rpc('set_user_role', {
      p_actor_id: adminId,
      p_user_id: studentCId,
      p_new_role: 'owner',
    })
    expect(promote.error).toBeNull()

    const promoted = await admin.from('profiles').select('role').eq('id', studentCId).single()
    expect(promoted.data?.role).toBe('owner')

    const demote = await admin.rpc('set_user_role', {
      p_actor_id: adminId,
      p_user_id: studentCId,
      p_new_role: 'student',
    })
    expect(demote.error).toBeNull()

    const lastAdmin = await admin.rpc('set_user_role', {
      p_actor_id: adminId,
      p_user_id: adminId,
      p_new_role: 'student',
    })
    expect(lastAdmin.error).not.toBeNull()
  })

  it('returns no private data to anonymous REST clients', async () => {
    const profiles = await anon.from('profiles').select('*')
    expect(profiles.error).toBeNull()
    expect(profiles.data).toHaveLength(0)

    const privateTables = [
      'conversations',
      'messages',
      'saved_listings',
      'notifications',
      'reports',
      'payments',
      'listing_events',
      'admin_audit_log',
    ]

    for (const table of privateTables) {
      const result = await anon.from(table).select('*').limit(5)
      if (!result.error) {
        expect(result.data, `${table} leaked rows to anon`).toHaveLength(0)
      }
    }

    const listings = await anon.from('listings').select('id, status')
    expect(listings.error).toBeNull()
    expect(listings.data!.every((row) => row.status === 'approved')).toBe(true)

    const listingView = await anon.from('listings_with_stats').select('id, status')
    expect(listingView.error).toBeNull()
    expect(listingView.data!.every((row) => row.status === 'approved')).toBe(true)

    const colleges = await anon.from('colleges').select('id, name').limit(5)
    expect(colleges.error).toBeNull()
    expect(colleges.data!.length).toBeGreaterThanOrEqual(1)
  })

  it('enforces storage folder ownership and serves public files', async () => {
    const ownPath = `${studentBId}/rls-${runId}.png`
    const otherPath = `${ownerId}/rls-${runId}.png`
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2nXQAAAAASUVORK5CYII=',
      'base64',
    )

    const ownUpload = await studentB.storage
      .from('listing-photos')
      .upload(ownPath, png, { contentType: 'image/png', upsert: true })
    expect(ownUpload.error).toBeNull()

    const otherUpload = await studentB.storage
      .from('listing-photos')
      .upload(otherPath, png, { contentType: 'image/png', upsert: true })
    expect(otherUpload.error).not.toBeNull()

    const publicUrl = studentB.storage.from('listing-photos').getPublicUrl(ownPath).data.publicUrl
    const publicResponse = await fetch(publicUrl)
    expect(publicResponse.status).toBe(200)

    const otherDelete = await studentB.storage.from('listing-photos').remove([otherPath])
    expect(otherDelete.error === null ? otherDelete.data : []).toHaveLength(0)

    const ownDelete = await studentB.storage.from('listing-photos').remove([ownPath])
    expect(ownDelete.error).toBeNull()
  })
})
