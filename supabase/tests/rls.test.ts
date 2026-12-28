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
let ownerB: SupabaseClient
let studentB: SupabaseClient
let studentC: SupabaseClient
let adminUser: SupabaseClient

let ownerId: string
let ownerBId: string
let studentBId: string
let studentCId: string
let adminId: string
let collegeId: string

let approvedId: string
let draftId: string
let reportListingId: string
let ownerBListingId: string
let ownerBDraftId: string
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

async function insertListing(
  listingOwnerId: string,
  overrides: Record<string, unknown> = {},
) {
  const { data, error } = await admin
    .from('listings')
    .insert({
      owner_id: listingOwnerId,
      college_id: collegeId,
      title: `[TEST] extra ${runId}`,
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
      status: 'approved',
      is_available: true,
      is_verified: false,
      is_demo: true,
      ...overrides,
    })
    .select('id')
    .single()

  if (error) throw error
  createdListingIds.push(data.id)
  return data.id as string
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
  const ownerBAccount = await createUser('owner-b', 'owner')
  const studentBAccount = await createUser('student-b', 'student')
  const studentCAccount = await createUser('student-c', 'student')
  const adminAccount = await createUser('admin', 'admin')

  ownerId = ownerAccount.id
  ownerBId = ownerBAccount.id
  studentBId = studentBAccount.id
  studentCId = studentCAccount.id
  adminId = adminAccount.id

  owner = ownerAccount.client
  ownerB = ownerBAccount.client
  studentB = studentBAccount.client
  studentC = studentCAccount.client
  adminUser = adminAccount.client

  approvedId = await createListing(ownerId, 'approved', 'approved listing')
  draftId = await createListing(ownerId, 'draft', 'draft listing')
  reportListingId = await createListing(ownerId, 'approved', 'reported listing')
  ownerBListingId = await createListing(ownerBId, 'approved', 'owner b listing')
  ownerBDraftId = await createListing(ownerBId, 'draft', 'owner b draft')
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

    const ownEvents = await studentB
      .from('listing_events')
      .select('event_type, user_id')
      .eq('listing_id', approvedId)
    expect(ownEvents.error).toBeNull()
    expect(ownEvents.data!.length).toBeGreaterThanOrEqual(2)
    expect(ownEvents.data!.every((row) => row.user_id === studentBId)).toBe(true)

    const otherEvents = await studentC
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

    // A permanent admin account may exist in staging. Demoting our disposable
    // test admin is only blocked when it is the last admin left.
    const { data: otherAdmins } = await admin
      .from('profiles')
      .select('id')
      .eq('role', 'admin')
      .neq('id', adminId)
      .limit(1)
    const otherAdminId = (otherAdmins?.[0] as { id: string } | undefined)?.id

    const lastAdmin = await admin.rpc('set_user_role', {
      p_actor_id: adminId,
      p_user_id: adminId,
      p_new_role: 'student',
    })

    if (otherAdminId) {
      expect(lastAdmin.error).toBeNull()
      const restored = await admin.rpc('set_user_role', {
        p_actor_id: otherAdminId,
        p_user_id: adminId,
        p_new_role: 'admin',
      })
      expect(restored.error).toBeNull()
    } else {
      expect(lastAdmin.error).not.toBeNull()
    }
  })

  it('returns no private data to anonymous REST clients', async () => {
    const profiles = await anon.from('profiles').select('*')
    expect(profiles.error).toBeNull()
    expect(profiles.data).toHaveLength(0)

    const privateTables = [
      'conversations',
      'messages',
      'saved_listings',
      'saved_searches',
      'enquiries',
      'support_requests',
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

  it("isolates owners from each other's listings, payments and events", async () => {
    const ownRead = await ownerB.from('listings').select('id').eq('id', ownerBListingId)
    expect(ownRead.error).toBeNull()
    expect(ownRead.data).toHaveLength(1)

    // Approved listings are publicly readable; drafts stay private to the owner.
    const crossRead = await ownerB.from('listings').select('id').eq('id', draftId)
    expect(crossRead.error).toBeNull()
    expect(crossRead.data).toHaveLength(0)

    const crossUpdate = await ownerB
      .from('listings')
      .update({ title: '[TEST] owner b hacked' })
      .eq('id', approvedId)
      .select('id')
    expect(crossUpdate.error === null ? crossUpdate.data : []).toHaveLength(0)

    const crossDelete = await ownerB.from('listings').delete().eq('id', approvedId).select('id')
    expect(crossDelete.error === null ? crossDelete.data : []).toHaveLength(0)

    const ownerAReadB = await owner.from('listings').select('id').eq('id', ownerBDraftId)
    expect(ownerAReadB.error).toBeNull()
    expect(ownerAReadB.data).toHaveLength(0)

    const unchanged = await admin.from('listings').select('id').eq('id', approvedId)
    expect(unchanged.data).toHaveLength(1)

    const crossEvents = await ownerB.from('listing_events').select('id').eq('listing_id', approvedId)
    expect(crossEvents.error).toBeNull()
    expect(crossEvents.data).toHaveLength(0)

    const crossPayment = await ownerB.from('payments').select('id').eq('id', paymentId)
    expect(crossPayment.error).toBeNull()
    expect(crossPayment.data).toHaveLength(0)

    const studentProfile = await owner.from('profiles').select('id, phone').eq('id', studentBId)
    expect(studentProfile.error).toBeNull()
    expect(studentProfile.data).toHaveLength(0)
  })

  it('keeps saved searches private and notifies matching students once', async () => {
    const insertSearch = await studentB
      .from('saved_searches')
      .insert({
        user_id: studentBId,
        name: 'Ramapuram wifi under 12k',
        area: 'Ramapuram',
        min_rent: 5000,
        max_rent: 12000,
        gender: 'Mixed',
        amenities: ['wifi'],
        is_active: true,
      })
      .select('id')
      .single()
    expect(insertSearch.error).toBeNull()
    const searchId = insertSearch.data!.id as string

    const ownRead = await studentB.from('saved_searches').select('id').eq('id', searchId)
    expect(ownRead.data).toHaveLength(1)

    const crossRead = await studentC.from('saved_searches').select('id').eq('id', searchId)
    expect(crossRead.error).toBeNull()
    expect(crossRead.data).toHaveLength(0)

    const crossUpdate = await studentC
      .from('saved_searches')
      .update({ is_active: false })
      .eq('id', searchId)
      .select('id')
    expect(crossUpdate.error === null ? crossUpdate.data : []).toHaveLength(0)

    const crossDelete = await studentC.from('saved_searches').delete().eq('id', searchId).select('id')
    expect(crossDelete.error === null ? crossDelete.data : []).toHaveLength(0)

    const stillActive = await studentB
      .from('saved_searches')
      .select('is_active')
      .eq('id', searchId)
      .single()
    expect(stillActive.data?.is_active).toBe(true)

    const spoof = await studentC.from('saved_searches').insert({
      user_id: studentBId,
      name: 'Hijack alert',
    })
    expect(spoof.error).not.toBeNull()

    const ownerInsert = await owner.from('saved_searches').insert({
      user_id: ownerId,
      name: 'Owner alert',
    })
    expect(ownerInsert.error).not.toBeNull()

    const matchingListingId = await insertListing(ownerId, {
      title: `[TEST] match ${runId}`,
      area: 'Ramapuram',
      monthly_rent: 8500,
      gender: 'Mixed',
      wifi: true,
      is_available: true,
      status: 'approved',
    })

    const matchLink = `/listings/${matchingListingId}`
    const notes = await studentB
      .from('notifications')
      .select('id, type, link')
      .eq('user_id', studentBId)
      .eq('type', 'saved_search_match')
      .eq('link', matchLink)
    expect(notes.error).toBeNull()
    expect(notes.data).toHaveLength(1)

    const otherStudentNotes = await studentC
      .from('notifications')
      .select('id')
      .eq('user_id', studentBId)
      .eq('type', 'saved_search_match')
    expect(otherStudentNotes.error).toBeNull()
    expect(otherStudentNotes.data).toHaveLength(0)

    // Re-approving the same listing must not duplicate the alert.
    await admin.from('listings').update({ status: 'pending' }).eq('id', matchingListingId)
    await admin.from('listings').update({ status: 'approved' }).eq('id', matchingListingId)

    const afterReapprove = await studentB
      .from('notifications')
      .select('id')
      .eq('user_id', studentBId)
      .eq('link', matchLink)
    expect(afterReapprove.data).toHaveLength(1)

    // Students who switch match alerts off get no new notification.
    const prefsOff = await studentB
      .from('profiles')
      .update({ notification_preferences: { matches: false, enquiries: true, updates: true } })
      .eq('id', studentBId)
      .select('notification_preferences')
      .single()
    expect(prefsOff.error).toBeNull()

    const quietListingId = await insertListing(ownerId, {
      title: `[TEST] quiet match ${runId}`,
      area: 'Ramapuram',
      monthly_rent: 8500,
      wifi: true,
    })
    const quietNotes = await studentB
      .from('notifications')
      .select('id')
      .eq('user_id', studentBId)
      .eq('link', `/listings/${quietListingId}`)
    expect(quietNotes.data).toHaveLength(0)

    await studentB
      .from('profiles')
      .update({ notification_preferences: { matches: true, enquiries: true, updates: true } })
      .eq('id', studentBId)
    await studentB.from('saved_searches').delete().eq('id', searchId)
    await admin
      .from('notifications')
      .delete()
      .eq('user_id', studentBId)
      .eq('type', 'saved_search_match')
  })

  it('snapshots the listing rent on saved rooms and ignores spoofed prices', async () => {
    const save = await studentC
      .from('saved_listings')
      .insert({ user_id: studentCId, listing_id: approvedId, price_at_save: 1 })
      .select('price_at_save')
      .single()
    expect(save.error).toBeNull()
    expect(save.data?.price_at_save).toBe(9000)

    const cleanup = await studentC
      .from('saved_listings')
      .delete()
      .eq('user_id', studentCId)
      .eq('listing_id', approvedId)
    expect(cleanup.error).toBeNull()
  })

  it('logs one enquiry per student and listing with owner-only statuses', async () => {
    const setupProfile = await admin
      .from('profiles')
      .update({ full_name: 'Ananya Verma', college_year: '2nd Year' })
      .eq('id', studentBId)
    expect(setupProfile.error).toBeNull()

    const directInsert = await studentB.from('enquiries').insert({
      listing_id: approvedId,
      student_id: studentBId,
      owner_id: ownerId,
    })
    expect(directInsert.error).not.toBeNull()

    const ownerContact = await owner.rpc('log_listing_contact', {
      p_listing_id: approvedId,
      p_source: 'call',
    })
    expect(ownerContact.error).not.toBeNull()
    expect(ownerContact.error?.code).toBe('42501')

    const anonContact = await anon.rpc('log_listing_contact', {
      p_listing_id: approvedId,
      p_source: 'call',
    })
    expect(anonContact.error).not.toBeNull()

    const badSource = await studentB.rpc('log_listing_contact', {
      p_listing_id: approvedId,
      p_source: 'carrier_pigeon',
    })
    expect(badSource.error?.code).toBe('22023')

    const draftContact = await studentB.rpc('log_listing_contact', {
      p_listing_id: draftId,
      p_source: 'call',
    })
    expect(draftContact.error?.code).toBe('P0002')

    const missingContact = await studentB.rpc('log_listing_contact', {
      p_listing_id: randomUUID(),
      p_source: 'call',
    })
    expect(missingContact.error?.code).toBe('P0002')

    const firstContact = await studentB.rpc('log_listing_contact', {
      p_listing_id: approvedId,
      p_source: 'call',
    })
    expect(firstContact.error).toBeNull()
    const enquiryId = firstContact.data as string
    expect(typeof enquiryId).toBe('string')

    const enquiry = await studentB
      .from('enquiries')
      .select(
        'id, listing_id, student_id, owner_id, source, status, student_first_name, student_year',
      )
      .eq('id', enquiryId)
      .single()
    expect(enquiry.error).toBeNull()
    expect(enquiry.data).toMatchObject({
      listing_id: approvedId,
      student_id: studentBId,
      owner_id: ownerId,
      source: 'call',
      status: 'new',
      student_first_name: 'Ananya',
      student_year: '2nd Year',
    })

    const ownerRead = await owner.from('enquiries').select('id').eq('id', enquiryId)
    expect(ownerRead.data).toHaveLength(1)

    const otherOwnerRead = await ownerB.from('enquiries').select('id').eq('id', enquiryId)
    expect(otherOwnerRead.error).toBeNull()
    expect(otherOwnerRead.data).toHaveLength(0)

    const otherStudentRead = await studentC.from('enquiries').select('id').eq('id', enquiryId)
    expect(otherStudentRead.error).toBeNull()
    expect(otherStudentRead.data).toHaveLength(0)

    const ownerNotes = await owner
      .from('notifications')
      .select('type, link')
      .eq('user_id', ownerId)
      .eq('type', 'new_message')
      .eq('link', '/owner/enquiries')
    expect(ownerNotes.error).toBeNull()
    expect(ownerNotes.data!.length).toBeGreaterThanOrEqual(1)
    const noteCount = ownerNotes.data!.length

    const studentReadsOwnerNotes = await studentB
      .from('notifications')
      .select('id')
      .eq('user_id', ownerId)
    expect(studentReadsOwnerNotes.error).toBeNull()
    expect(studentReadsOwnerNotes.data).toHaveLength(0)

    const secondContact = await studentB.rpc('log_listing_contact', {
      p_listing_id: approvedId,
      p_source: 'whatsapp',
    })
    expect(secondContact.error).toBeNull()
    expect(secondContact.data).toBe(enquiryId)

    const rows = await studentB
      .from('enquiries')
      .select('id, source')
      .eq('listing_id', approvedId)
      .eq('student_id', studentBId)
    expect(rows.data).toHaveLength(1)
    expect(rows.data?.[0]?.source).toBe('whatsapp')

    const sourceTamper = await studentB
      .from('enquiries')
      .update({ source: 'call' })
      .eq('id', enquiryId)
      .select('source')
    expect(sourceTamper.error?.code).toBe('42501')

    const notesAfter = await owner
      .from('notifications')
      .select('id')
      .eq('user_id', ownerId)
      .eq('type', 'new_message')
      .eq('link', '/owner/enquiries')
    expect(notesAfter.data?.length).toBe(noteCount)

    const events = await owner
      .from('listing_events')
      .select('event_type')
      .eq('listing_id', approvedId)
      .eq('user_id', studentBId)
    expect(events.error).toBeNull()
    const eventTypes = (events.data ?? []).map((row) => row.event_type)
    expect(eventTypes).toEqual(expect.arrayContaining(['contact_click', 'whatsapp_click']))

    const crossOwnerEvents = await ownerB
      .from('listing_events')
      .select('id')
      .eq('listing_id', approvedId)
      .eq('user_id', studentBId)
    expect(crossOwnerEvents.error).toBeNull()
    expect(crossOwnerEvents.data).toHaveLength(0)

    const ownerMarksVisited = await owner
      .from('enquiries')
      .update({ status: 'visited' })
      .eq('id', enquiryId)
      .select('status')
      .single()
    expect(ownerMarksVisited.error).toBeNull()
    expect(ownerMarksVisited.data?.status).toBe('visited')

    for (const status of ['contacted', 'filled']) {
      const update = await owner
        .from('enquiries')
        .update({ status })
        .eq('id', enquiryId)
        .select('status')
        .single()
      expect(update.error).toBeNull()
      expect(update.data?.status).toBe(status)
    }

    const ownerNotInterested = await owner
      .from('enquiries')
      .update({ status: 'not_interested' })
      .eq('id', enquiryId)
      .select('status')
    expect(ownerNotInterested.error?.code).toBe('22023')

    const studentInterested = await studentB
      .from('enquiries')
      .update({ status: 'contacted' })
      .eq('id', enquiryId)
      .select('status')
    expect(studentInterested.error?.code).toBe('22023')

    const identityTamper = await studentB
      .from('enquiries')
      .update({ student_first_name: 'Mallory' })
      .eq('id', enquiryId)
      .select('student_first_name')
    expect(identityTamper.error?.code).toBe('42501')

    const studentOptsOut = await studentB
      .from('enquiries')
      .update({ status: 'not_interested' })
      .eq('id', enquiryId)
      .select('status')
      .single()
    expect(studentOptsOut.error).toBeNull()
    expect(studentOptsOut.data?.status).toBe('not_interested')

    const crossOwnerUpdate = await ownerB
      .from('enquiries')
      .update({ status: 'contacted' })
      .eq('id', enquiryId)
      .select('id')
    expect(crossOwnerUpdate.error === null ? crossOwnerUpdate.data : []).toHaveLength(0)

    const finalStatus = await admin
      .from('enquiries')
      .select('status, student_first_name')
      .eq('id', enquiryId)
      .single()
    expect(finalStatus.data).toEqual({ status: 'not_interested', student_first_name: 'Ananya' })
  })

  it('limits owner analytics to own listings and validates parameters', async () => {
    const studentCall = await studentB.rpc('owner_listing_analytics', {
      p_days: 7,
      p_limit: 20,
      p_offset: 0,
    })
    expect(studentCall.error?.code).toBe('42501')

    const anonCall = await anon.rpc('owner_listing_analytics', {
      p_days: 7,
      p_limit: 20,
      p_offset: 0,
    })
    expect(anonCall.error).not.toBeNull()

    for (const args of [
      { p_days: 14, p_limit: 20, p_offset: 0 },
      { p_days: 7, p_limit: 0, p_offset: 0 },
      { p_days: 7, p_limit: 51, p_offset: 0 },
      { p_days: 7, p_limit: 20, p_offset: -1 },
    ]) {
      const invalid = await owner.rpc('owner_listing_analytics', args)
      expect(invalid.error?.code, JSON.stringify(args)).toBe('22023')
    }

    const ownListings = await admin.from('listings').select('id').eq('owner_id', ownerId)
    const ownIds = new Set((ownListings.data ?? []).map((row) => row.id as string))

    const ownerStats = await owner.rpc('owner_listing_analytics', {
      p_days: 7,
      p_limit: 50,
      p_offset: 0,
    })
    expect(ownerStats.error).toBeNull()
    const rows = (ownerStats.data ?? []) as Array<Record<string, unknown>>
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((row) => ownIds.has(row.listing_id as string))).toBe(true)
    expect(rows.some((row) => row.listing_id === ownerBListingId)).toBe(false)

    const approvedRow = rows.find((row) => row.listing_id === approvedId)
    expect(approvedRow).toBeTruthy()
    expect(Number(approvedRow?.views)).toBeGreaterThanOrEqual(1)
    expect(Number(approvedRow?.contact_clicks)).toBeGreaterThanOrEqual(2)
    expect(Number(approvedRow?.enquiries)).toBeGreaterThanOrEqual(1)
    expect(Number(approvedRow?.total_count)).toBe(ownIds.size)

    const ownerBStats = await ownerB.rpc('owner_listing_analytics', {
      p_days: 30,
      p_limit: 50,
      p_offset: 0,
    })
    expect(ownerBStats.error).toBeNull()
    const bRows = (ownerBStats.data ?? []) as Array<Record<string, unknown>>
    expect(bRows.map((row) => row.listing_id)).toContain(ownerBListingId)
    expect(bRows.every((row) => row.listing_id !== approvedId)).toBe(true)
    expect(
      bRows.every(
        (row) => row.listing_id === ownerBListingId || row.listing_id === ownerBDraftId,
      ),
    ).toBe(true)
    expect(Number(bRows[0]?.total_count)).toBe(2)
  })

  it('records one recent view per ten minutes and lets only the viewer clear it', async () => {
    const freshListingId = await insertListing(ownerId, {
      title: `[TEST] view history ${runId}`,
    })

    const ownerCall = await owner.rpc('log_listing_view', { p_listing_id: freshListingId })
    expect(ownerCall.error?.code).toBe('42501')

    const anonCall = await anon.rpc('log_listing_view', { p_listing_id: freshListingId })
    expect(anonCall.error).not.toBeNull()

    const draftView = await studentB.rpc('log_listing_view', { p_listing_id: draftId })
    expect(draftView.error?.code).toBe('P0002')

    const directInsert = await studentB.from('listing_events').insert({
      listing_id: freshListingId,
      user_id: studentBId,
      event_type: 'view',
    })
    expect(directInsert.error).not.toBeNull()

    const firstView = await studentC.rpc('log_listing_view', { p_listing_id: freshListingId })
    expect(firstView.error).toBeNull()
    const secondView = await studentC.rpc('log_listing_view', { p_listing_id: freshListingId })
    expect(secondView.error).toBeNull()

    const viewEvents = await studentC
      .from('listing_events')
      .select('id, event_type, user_id')
      .eq('listing_id', freshListingId)
      .eq('user_id', studentCId)
    expect(viewEvents.error).toBeNull()
    expect(viewEvents.data).toHaveLength(1)
    const viewEventId = viewEvents.data![0]!.id as string

    const otherStudentEvents = await studentB
      .from('listing_events')
      .select('id')
      .eq('listing_id', freshListingId)
    expect(otherStudentEvents.error).toBeNull()
    expect(otherStudentEvents.data).toHaveLength(0)

    const ownerEvents = await owner
      .from('listing_events')
      .select('event_type')
      .eq('listing_id', freshListingId)
    expect(ownerEvents.error).toBeNull()
    expect(ownerEvents.data).toHaveLength(1)

    const crossOwnerEvents = await ownerB
      .from('listing_events')
      .select('id')
      .eq('listing_id', freshListingId)
    expect(crossOwnerEvents.error).toBeNull()
    expect(crossOwnerEvents.data).toHaveLength(0)

    const otherDelete = await studentB
      .from('listing_events')
      .delete()
      .eq('id', viewEventId)
      .select('id')
    expect(otherDelete.error === null ? otherDelete.data : []).toHaveLength(0)
    const stillThere = await studentC.from('listing_events').select('id').eq('id', viewEventId)
    expect(stillThere.data).toHaveLength(1)

    const ownDelete = await studentC.from('listing_events').delete().eq('id', viewEventId).select('id')
    expect(ownDelete.error).toBeNull()
    expect(ownDelete.data).toHaveLength(1)

    const afterDelete = await admin
      .from('listing_events')
      .select('id')
      .eq('listing_id', freshListingId)
    expect(afterDelete.data).toHaveLength(0)
  })

  it('keeps support requests scoped to their owner and admin', async () => {
    const message = 'Please help with my listing details near campus.'
    const ownerInsert = await owner
      .from('support_requests')
      .insert({ user_id: ownerId, topic: 'other', message })
      .select('id, status')
      .single()
    expect(ownerInsert.error).toBeNull()
    const supportId = ownerInsert.data!.id as string
    expect(ownerInsert.data?.status).toBe('open')

    const crossListing = await owner
      .from('support_requests')
      .insert({
        user_id: ownerId,
        listing_id: ownerBListingId,
        topic: 'listing',
        message,
      })
      .select('id')
    expect(crossListing.error).not.toBeNull()

    const spoofed = await ownerB
      .from('support_requests')
      .insert({ user_id: ownerId, topic: 'other', message })
      .select('id')
    expect(spoofed.error).not.toBeNull()

    const studentInsert = await studentB
      .from('support_requests')
      .insert({ user_id: studentBId, topic: 'other', message })
      .select('id')
    expect(studentInsert.error).not.toBeNull()

    const ownRead = await owner.from('support_requests').select('id').eq('id', supportId)
    expect(ownRead.data).toHaveLength(1)

    const otherOwnerRead = await ownerB.from('support_requests').select('id').eq('id', supportId)
    expect(otherOwnerRead.error).toBeNull()
    expect(otherOwnerRead.data).toHaveLength(0)

    const studentRead = await studentB.from('support_requests').select('id').eq('id', supportId)
    expect(studentRead.error).toBeNull()
    expect(studentRead.data).toHaveLength(0)

    const ownerResolve = await owner
      .from('support_requests')
      .update({ status: 'resolved' })
      .eq('id', supportId)
      .select('status')
    expect(ownerResolve.error === null ? ownerResolve.data : []).toHaveLength(0)
    const stillOpen = await admin.from('support_requests').select('status').eq('id', supportId).single()
    expect(stillOpen.data?.status).toBe('open')

    const adminRead = await adminUser.from('support_requests').select('id').eq('id', supportId)
    expect(adminRead.data).toHaveLength(1)

    const adminResolve = await adminUser
      .from('support_requests')
      .update({ status: 'resolved' })
      .eq('id', supportId)
      .select('status')
      .single()
    expect(adminResolve.error).toBeNull()
    expect(adminResolve.data?.status).toBe('resolved')
  })

  it('handles owner verification requests and blocks direct status updates', async () => {
    const studentCall = await studentB.rpc('request_owner_verification', {
      p_message: 'Student cannot request this.',
    })
    expect(studentCall.error?.code).toBe('42501')

    const anonCall = await anon.rpc('request_owner_verification', {
      p_message: 'Anonymous cannot request this.',
    })
    expect(anonCall.error).not.toBeNull()

    const shortMessage = await owner.rpc('request_owner_verification', { p_message: 'too short' })
    expect(shortMessage.error?.code).toBe('22023')

    const validMessage = 'Please schedule a visit for our Ramapuram property this weekend.'
    const request = await owner.rpc('request_owner_verification', { p_message: validMessage })
    expect(request.error).toBeNull()

    const profile = await owner
      .from('profiles')
      .select('id_verification_status, verification_requested_at')
      .eq('id', ownerId)
      .single()
    expect(profile.error).toBeNull()
    expect(profile.data?.id_verification_status).toBe('pending')
    expect(profile.data?.verification_requested_at).toBeTruthy()

    const openRequests = await owner
      .from('support_requests')
      .select('id, topic, message, status')
      .eq('user_id', ownerId)
      .eq('topic', 'verification')
    expect(openRequests.error).toBeNull()
    expect(openRequests.data).toHaveLength(1)
    expect(openRequests.data?.[0]?.message).toBe(validMessage)
    expect(openRequests.data?.[0]?.status).toBe('open')

    const repeated = await owner.rpc('request_owner_verification', { p_message: validMessage })
    expect(repeated.error).toBeNull()
    const afterRepeat = await owner
      .from('support_requests')
      .select('id')
      .eq('user_id', ownerId)
      .eq('topic', 'verification')
      .eq('status', 'open')
    expect(afterRepeat.data).toHaveLength(1)

    const directStatus = await owner
      .from('profiles')
      .update({ id_verification_status: 'verified' })
      .eq('id', ownerId)
      .select('id_verification_status')
    expect(directStatus.error).not.toBeNull()

    const directRequestedAt = await owner
      .from('profiles')
      .update({ verification_requested_at: new Date().toISOString() })
      .eq('id', ownerId)
      .select('id')
    expect(directRequestedAt.error).not.toBeNull()

    const stillPending = await admin
      .from('profiles')
      .select('id_verification_status')
      .eq('id', ownerId)
      .single()
    expect(stillPending.data?.id_verification_status).toBe('pending')

    const prefs = await owner
      .from('profiles')
      .update({ notification_preferences: { matches: true, enquiries: true, updates: true } })
      .eq('id', ownerId)
      .select('notification_preferences')
      .single()
    expect(prefs.error).toBeNull()
  })

  it('enforces bed, surroundings and featured limits on listings', async () => {
    const featured = await owner
      .from('listings')
      .update({ is_featured: true, featured_until: '2099-01-01T00:00:00Z' })
      .eq('id', draftId)
      .select('is_featured, featured_until')
      .single()
    expect(featured.error).toBeNull()
    expect(featured.data?.is_featured).toBe(false)
    expect(featured.data?.featured_until).toBeNull()

    const zeroBeds = await owner
      .from('listings')
      .update({ total_beds: 0 })
      .eq('id', draftId)
      .select('id')
    expect(zeroBeds.error).not.toBeNull()

    const tooManyBeds = await owner
      .from('listings')
      .update({ total_beds: 201 })
      .eq('id', draftId)
      .select('id')
    expect(tooManyBeds.error).not.toBeNull()

    const tooManyVacant = await owner
      .from('listings')
      .update({ vacant_beds: 2 })
      .eq('id', draftId)
      .select('id')
    expect(tooManyVacant.error).not.toBeNull()

    const tooManyTags = await owner
      .from('listings')
      .update({ surroundings: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7', 'a8', 'a9'] })
      .eq('id', draftId)
      .select('id')
    expect(tooManyTags.error).not.toBeNull()

    const validCapacity = await owner
      .from('listings')
      .update({ total_beds: 4, vacant_beds: 4, surroundings: ['Near campus gate', 'Bus stop'] })
      .eq('id', draftId)
      .select('total_beds, vacant_beds, surroundings')
      .single()
    expect(validCapacity.error).toBeNull()
    expect(validCapacity.data).toMatchObject({ total_beds: 4, vacant_beds: 4 })
  })

  it('gates reviews on contact and lets owners report abusive reviews', async () => {
    const studentCReview = await studentC.from('reviews').insert({
      listing_id: approvedId,
      reviewer_id: studentCId,
      rating: 5,
      comment: 'Never contacted the owner.',
    })
    expect(studentCReview.error).not.toBeNull()

    const ownerReview = await owner.from('reviews').insert({
      listing_id: approvedId,
      reviewer_id: ownerId,
      rating: 5,
      comment: 'Owner self review.',
    })
    expect(ownerReview.error).not.toBeNull()

    const studentBReview = await studentB
      .from('reviews')
      .insert({
        listing_id: approvedId,
        reviewer_id: studentBId,
        rating: 4,
        comment: 'Good room, responsive owner.',
      })
      .select('id')
      .single()
    expect(studentBReview.error).toBeNull()
    const reviewId = studentBReview.data!.id as string

    const otherDelete = await studentC.from('reviews').delete().eq('id', reviewId).select('id')
    expect(otherDelete.error === null ? otherDelete.data : []).toHaveLength(0)
    const stillExists = await admin.from('reviews').select('id').eq('id', reviewId)
    expect(stillExists.data).toHaveLength(1)

    const ownDelete = await studentB.from('reviews').delete().eq('id', reviewId)
    expect(ownDelete.error).toBeNull()
    const deleted = await admin.from('reviews').select('id').eq('id', reviewId)
    expect(deleted.data).toHaveLength(0)

    // Recreate a review so the owner can report it.
    const secondReview = await studentB
      .from('reviews')
      .insert({
        listing_id: approvedId,
        reviewer_id: studentBId,
        rating: 1,
        comment: 'Abusive test review for report flow.',
      })
      .select('id')
      .single()
    expect(secondReview.error).toBeNull()
    const reportableReviewId = secondReview.data!.id as string

    const ownerBReport = await ownerB.from('reports').insert({
      listing_id: approvedId,
      reported_by: ownerBId,
      review_id: reportableReviewId,
      reason: 'rude_owner',
      description: 'Owner B does not own this listing.',
    })
    expect(ownerBReport.error).not.toBeNull()

    const mismatchReport = await owner.from('reports').insert({
      listing_id: draftId,
      reported_by: ownerId,
      review_id: reportableReviewId,
      reason: 'rude_owner',
      description: 'Mismatched listing and review.',
    })
    expect(mismatchReport.error).not.toBeNull()

    const ownerReport = await owner.from('reports').insert({
      listing_id: approvedId,
      reported_by: ownerId,
      review_id: reportableReviewId,
      reason: 'rude_owner',
      description: 'Abusive review of our room.',
    })
    expect(ownerReport.error).toBeNull()

    const duplicateReport = await owner.from('reports').insert({
      listing_id: approvedId,
      reported_by: ownerId,
      review_id: reportableReviewId,
      reason: 'rude_owner',
    })
    expect(duplicateReport.error).not.toBeNull()

    // A review report does not count towards hiding the listing.
    const listingStillVisible = await anon.from('listings').select('id').eq('id', approvedId)
    expect(listingStillVisible.data).toHaveLength(1)

    // Deleting the review removes its reports through the cascade.
    const deleteReportedReview = await studentB
      .from('reviews')
      .delete()
      .eq('id', reportableReviewId)
    expect(deleteReportedReview.error).toBeNull()
    const cascadeCheck = await admin.from('reports').select('id').eq('review_id', reportableReviewId)
    expect(cascadeCheck.data).toHaveLength(0)
  })

  it('keeps inquiries participant-only, blocks duplicate open messages and unlocks reviews', async () => {
    const inquiryListingId = await insertListing(ownerId, {
      title: `[TEST] inquiry listing ${runId}`,
      is_demo: false,
      status: 'approved',
      is_available: true,
      vacant_beds: 2,
      total_beds: 2,
    })
    const unavailableListingId = await insertListing(ownerId, {
      title: `[TEST] unavailable inquiry listing ${runId}`,
      is_demo: false,
      status: 'approved',
      is_available: false,
      vacant_beds: 0,
      total_beds: 2,
    })
    const pendingListingId = await insertListing(ownerId, {
      title: `[TEST] pending inquiry listing ${runId}`,
      is_demo: false,
      status: 'pending',
    })

    const anonInsert = await anon.from('inquiries').insert({
      listing_id: inquiryListingId,
      tenant_id: studentBId,
      message: 'Anonymous visitor should not be able to send this.',
    })
    expect(anonInsert.error).not.toBeNull()

    const ownerInsert = await owner.from('inquiries').insert({
      listing_id: inquiryListingId,
      tenant_id: ownerId,
      message: 'Owner cannot inquire about their own listing.',
    })
    expect(ownerInsert.error?.code).toBe('42501')

    const spoofedTenant = await studentB.from('inquiries').insert({
      listing_id: inquiryListingId,
      tenant_id: studentCId,
      message: 'Student B trying to post as student C.',
    })
    expect(spoofedTenant.error?.code).toBe('42501')

    const tooShort = await studentB.from('inquiries').insert({
      listing_id: inquiryListingId,
      tenant_id: studentBId,
      message: 'Too short',
    })
    expect(tooShort.error?.code).toBe('23514')

    const unavailableInsert = await studentB.from('inquiries').insert({
      listing_id: unavailableListingId,
      tenant_id: studentBId,
      message: 'Is this unavailable room open for inquiries?',
    })
    expect(unavailableInsert.error?.code).toBe('42501')

    const pendingInsert = await studentB.from('inquiries').insert({
      listing_id: pendingListingId,
      tenant_id: studentBId,
      message: 'Is this pending room open for inquiries?',
    })
    expect(pendingInsert.error?.code).toBe('42501')

    const firstInquiry = await studentB
      .from('inquiries')
      .insert({
        listing_id: inquiryListingId,
        tenant_id: studentBId,
        message: 'Hi, is this room available from next month?',
      })
      .select('id, status, message, created_at, updated_at')
      .single()
    expect(firstInquiry.error).toBeNull()
    expect(firstInquiry.data?.status).toBe('new')
    expect(firstInquiry.data?.message).toBe('Hi, is this room available from next month?')
    const inquiryId = firstInquiry.data!.id as string

    const duplicateOpen = await studentB.from('inquiries').insert({
      listing_id: inquiryListingId,
      tenant_id: studentBId,
      message: 'Sending a second message while the first is still open.',
    })
    expect(duplicateOpen.error?.code).toBe('23505')

    const tenantRead = await studentB
      .from('inquiries')
      .select('id, status')
      .eq('id', inquiryId)
    expect(tenantRead.error).toBeNull()
    expect(tenantRead.data).toHaveLength(1)

    const otherStudentRead = await studentC
      .from('inquiries')
      .select('id')
      .eq('id', inquiryId)
    expect(otherStudentRead.error).toBeNull()
    expect(otherStudentRead.data).toHaveLength(0)

    const ownerRead = await owner
      .from('inquiries')
      .select('id, status, message, tenant_id')
      .eq('id', inquiryId)
    expect(ownerRead.error).toBeNull()
    expect(ownerRead.data).toHaveLength(1)
    expect(ownerRead.data?.[0]).toMatchObject({
      status: 'new',
      message: 'Hi, is this room available from next month?',
      tenant_id: studentBId,
    })

    const otherOwnerRead = await ownerB.from('inquiries').select('id').eq('id', inquiryId)
    expect(otherOwnerRead.error).toBeNull()
    expect(otherOwnerRead.data).toHaveLength(0)

    const anonRead = await anon.from('inquiries').select('id').eq('id', inquiryId)
    expect(anonRead.error).not.toBeNull()

    const studentUpdate = await studentB
      .from('inquiries')
      .update({ status: 'contacted' })
      .eq('id', inquiryId)
      .select('status')
    expect(studentUpdate.error === null ? studentUpdate.data : []).toHaveLength(0)

    const otherOwnerUpdate = await ownerB
      .from('inquiries')
      .update({ status: 'contacted' })
      .eq('id', inquiryId)
      .select('status')
    expect(otherOwnerUpdate.error === null ? otherOwnerUpdate.data : []).toHaveLength(0)

    const messageTamper = await owner
      .from('inquiries')
      .update({ message: 'Owner rewrote the student message.' })
      .eq('id', inquiryId)
      .select('message')
    expect(messageTamper.error?.code).toBe('42501')

    const invalidStatus = await owner
      .from('inquiries')
      .update({ status: 'visited' })
      .eq('id', inquiryId)
      .select('status')
    expect(invalidStatus.error?.code).toBe('23514')

    const contacted = await owner
      .from('inquiries')
      .update({ status: 'contacted' })
      .eq('id', inquiryId)
      .select('status')
      .single()
    expect(contacted.error).toBeNull()
    expect(contacted.data?.status).toBe('contacted')

    const closed = await owner
      .from('inquiries')
      .update({ status: 'closed' })
      .eq('id', inquiryId)
      .select('status')
      .single()
    expect(closed.error).toBeNull()
    expect(closed.data?.status).toBe('closed')

    const studentDelete = await studentB.from('inquiries').delete().eq('id', inquiryId)
    expect(studentDelete.error?.code).toBe('42501')

    const ownerDelete = await owner.from('inquiries').delete().eq('id', inquiryId)
    expect(ownerDelete.error?.code).toBe('42501')

    // A closed inquiry still unlocks reviews for that room.
    const reviewAfterClosed = await studentB.from('reviews').insert({
      listing_id: inquiryListingId,
      reviewer_id: studentBId,
      rating: 4,
      comment: 'Inquiry went well and the owner replied quickly.',
    })
    expect(reviewAfterClosed.error).toBeNull()

    const followUpInquiry = await studentB
      .from('inquiries')
      .insert({
        listing_id: inquiryListingId,
        tenant_id: studentBId,
        message: 'Following up now that the first inquiry is closed.',
      })
      .select('id, status')
      .single()
    expect(followUpInquiry.error).toBeNull()
    expect(followUpInquiry.data?.id).not.toBe(inquiryId)
    expect(followUpInquiry.data?.status).toBe('new')

    // Before inquiring, student C cannot review; the inquiry unlocks it.
    const reviewBeforeInquiry = await studentC.from('reviews').insert({
      listing_id: inquiryListingId,
      reviewer_id: studentCId,
      rating: 5,
      comment: 'Trying to review without having contacted the owner.',
    })
    expect(reviewBeforeInquiry.error).not.toBeNull()

    const studentCInquiry = await studentC.from('inquiries').insert({
      listing_id: inquiryListingId,
      tenant_id: studentCId,
      message: 'Hello, I would like to ask about the room.',
    })
    expect(studentCInquiry.error).toBeNull()

    const reviewAfterInquiry = await studentC.from('reviews').insert({
      listing_id: inquiryListingId,
      reviewer_id: studentCId,
      rating: 5,
      comment: 'Inquiry unlocked my review for this room.',
    })
    expect(reviewAfterInquiry.error).toBeNull()
  })
})
