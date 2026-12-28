import { adminClient } from './supabase'

export const TEST_PASSWORD = 'RoomiTest123!'

export type TestRole = 'student' | 'owner' | 'admin'

export function uniqueEmail(tag: string) {
  const random = Math.random().toString(36).slice(2, 8)
  return `roomi.e2e.${Date.now()}.${random}.${tag}@gmail.com`
}

export async function getActiveCollege() {
  const { data, error } = await adminClient()
    .from('colleges')
    .select('id, name')
    .eq('is_active', true)
    .order('name')
    .limit(1)
    .single<{ id: string; name: string }>()
  if (error || !data) throw new Error(`No active college found: ${error?.message ?? 'empty'}`)
  return data
}

export async function createTestUser({
  email,
  role = 'student',
  complete = true,
  fullName = 'Roomi E2E User',
}: {
  email: string
  role?: TestRole
  complete?: boolean
  fullName?: string
}) {
  const admin = adminClient()
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: TEST_PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  })
  if (error || !data.user) throw new Error(`createUser failed: ${error?.message ?? 'no user'}`)

  const patch: Record<string, unknown> = { role, full_name: fullName }
  if (complete) {
    patch.phone = '+919876543210'
    if (role === 'owner') {
      patch.business_name = 'E2E Residency'
      patch.property_area = 'Ramapuram'
      patch.property_count = 8
    } else if (role === 'student') {
      const college = await getActiveCollege()
      patch.college_id = college.id
      patch.college_year = '2nd Year'
      patch.branch = 'Computer Science'
    }
  }

  const { error: profileError } = await admin.from('profiles').update(patch).eq('id', data.user.id)
  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id)
    throw new Error(`profile seed failed: ${profileError.message}`)
  }

  return { id: data.user.id, email }
}

export async function deleteUser(id: string) {
  await adminClient().auth.admin.deleteUser(id).catch(() => undefined)
}

export async function findAuthUser(email: string) {
  const admin = adminClient()
  const target = email.toLowerCase()
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 })
    if (error) throw new Error(`listUsers failed: ${error.message}`)
    const match = data.users.find((user) => user.email?.toLowerCase() === target)
    if (match) return match
    if (data.users.length < 1000) break
  }
  return null
}

export async function deleteUserByEmail(email: string) {
  const user = await findAuthUser(email)
  if (user) await deleteUser(user.id)
}

export async function getProfileRole(userId: string) {
  const { data, error } = await adminClient()
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .single<{ role: string }>()
  if (error) throw new Error(`profile lookup failed: ${error.message}`)
  return data.role
}
