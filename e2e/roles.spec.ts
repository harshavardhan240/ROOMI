import type { Page } from '@playwright/test'

import { requireEnv } from './helpers/env'
import { adminClient, anonClient } from './helpers/supabase'
import {
  TEST_PASSWORD,
  createTestUser,
  deleteUser,
  deleteUserByEmail,
  findAuthUser,
  getProfileRole,
} from './helpers/users'
import { expect, signIn, test } from './fixtures'

const createdUserIds: string[] = []

test.afterEach(async () => {
  while (createdUserIds.length > 0) {
    const id = createdUserIds.pop()
    if (id) await deleteUser(id)
  }
})

/**
 * Cross-role URLs must fail closed with HTTP 403. Middleware rewrites the
 * request to the internal /forbidden target, which renders the app's
 * forbidden boundary while keeping the address the visitor typed.
 */
async function expectForbidden(page: Page, path: string) {
  const response = await page.goto(path)
  expect(response, `no navigation response for ${path}`).not.toBeNull()
  expect(response!.status(), `${path} must answer with HTTP 403`).toBe(403)
  await expect(page).toHaveURL((url) => url.pathname === path)
  await expect(page.getByText('403 · Not for this account')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    "You don't have access to this part of Roomi.",
  )
}

test('students only get the student workspace and 403 on owner or admin URLs', async ({
  page,
}) => {
  const email = `roomi.e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.student@gmail.com`
  const user = await createTestUser({ email, role: 'student', fullName: 'Ananya Krishnan' })
  createdUserIds.push(user.id)

  await signIn(page, email, TEST_PASSWORD)
  await expect(page).toHaveURL(/\/student$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Find your next room, Ananya.',
  )
  await expect(page.locator('[data-dashboard-role="student"]')).toBeVisible()

  const studentNav = page.getByRole('navigation', { name: 'Student dashboard navigation' })
  await expect(studentNav).toBeVisible()
  await expect(studentNav.getByRole('link')).toHaveText([
    'Home',
    'Saved',
    'Recently viewed',
    'Enquiries',
    'My reviews',
    'Alerts',
    'Safety',
    'Profile',
  ])
  await expect(
    page.getByRole('navigation', { name: 'Owner dashboard navigation' }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('navigation', { name: 'Admin dashboard navigation' }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('link', { name: /Add a listing|My listings|Analytics|Promote|Payments/i }),
  ).toHaveCount(0)

  // Legacy URLs resolve into the student workspace.
  await page.goto('/dashboard')
  await expect(page).toHaveURL((url) => url.pathname === '/student')
  await page.goto('/saved')
  await expect(page).toHaveURL((url) => url.pathname === '/student/saved')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Your shortlist, side by side.',
  )
  await page.goto('/chat')
  await expect(page).toHaveURL((url) => url.pathname === '/student/enquiries')
  await page.goto('/profile')
  await expect(page).toHaveURL((url) => url.pathname === '/student/profile')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Your details, your rules.')

  // A completed student never sees onboarding again unless they ask to edit.
  await page.goto('/onboarding')
  await expect(page).toHaveURL((url) => url.pathname === '/student')

  for (const path of ['/admin', '/admin/listings', '/owner', '/owner/listings', '/add-listing']) {
    await expectForbidden(page, path)
  }
})

test('owners get the owner studio and never the admin console or student pages', async ({
  page,
}) => {
  const email = `roomi.e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.owner@gmail.com`
  const user = await createTestUser({ email, role: 'owner', fullName: 'Lakshmi Narayanan' })
  createdUserIds.push(user.id)

  await signIn(page, email, TEST_PASSWORD)
  await expect(page).toHaveURL(/\/owner$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Your rooms, at a glance.')
  await expect(page.locator('[data-dashboard-role="owner"]')).toBeVisible()

  const ownerNav = page.getByRole('navigation', { name: 'Owner dashboard navigation' })
  await expect(ownerNav).toBeVisible()
  await expect(ownerNav.getByRole('link')).toHaveText([
    'Overview',
    'My listings',
    'Enquiries',
    'Inquiries',
    'Reviews',
    'Analytics',
    'Promote',
    'Payments',
    'Profile',
  ])
  await expect(
    page.getByRole('navigation', { name: 'Student dashboard navigation' }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('navigation', { name: 'Admin dashboard navigation' }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('link', { name: /My reviews|Recently viewed|Moderation queue|Reports/i }),
  ).toHaveCount(0)

  // The legacy add-listing path lands in the owner listing editor.
  await page.goto('/add-listing')
  await expect(page).toHaveURL((url) => url.pathname === '/owner/listings/new')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Bring your room to campus.')

  await page.goto('/dashboard')
  await expect(page).toHaveURL((url) => url.pathname === '/owner')
  await page.goto('/saved')
  await expect(page).toHaveURL((url) => url.pathname === '/owner')
  await page.goto('/chat')
  await expect(page).toHaveURL((url) => url.pathname === '/owner/enquiries')
  await page.goto('/profile')
  await expect(page).toHaveURL((url) => url.pathname === '/owner/profile')
  await page.goto('/onboarding')
  await expect(page).toHaveURL((url) => url.pathname === '/owner')

  for (const path of ['/admin', '/admin/reports', '/student', '/student/saved']) {
    await expectForbidden(page, path)
  }
})

test('admins get the admin console only', async ({ page }) => {
  const email = `roomi.e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.admin@gmail.com`
  const user = await createTestUser({ email, role: 'admin', fullName: 'Roomi Admin' })
  createdUserIds.push(user.id)

  await signIn(page, email, TEST_PASSWORD)
  await expect(page).toHaveURL(/\/admin$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Keep Roomi trustworthy.')
  await expect(page.locator('[data-dashboard-role="admin"]')).toBeVisible()

  const adminNav = page.getByRole('navigation', { name: 'Admin dashboard navigation' })
  await expect(adminNav).toBeVisible()
  await expect(adminNav.getByRole('link')).toHaveText(['Overview', 'Listings', 'Reports', 'Profile'])
  await expect(
    page.getByRole('navigation', { name: 'Student dashboard navigation' }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('navigation', { name: 'Owner dashboard navigation' }),
  ).toHaveCount(0)
  await expect(
    page.getByRole('link', {
      name: /My listings|Saved|Recently viewed|Analytics|Promote|Payments|Add a listing/i,
    }),
  ).toHaveCount(0)

  await page.goto('/dashboard')
  await expect(page).toHaveURL((url) => url.pathname === '/admin')
  await page.goto('/saved')
  await expect(page).toHaveURL((url) => url.pathname === '/admin')
  await page.goto('/chat')
  await expect(page).toHaveURL((url) => url.pathname === '/admin')
  await page.goto('/profile')
  await expect(page).toHaveURL((url) => url.pathname === '/admin/profile')
  await page.goto('/onboarding')
  await expect(page).toHaveURL((url) => url.pathname === '/admin')

  for (const path of [
    '/owner',
    '/owner/listings',
    '/owner/listings/new',
    '/student',
    '/student/saved',
    '/add-listing',
  ]) {
    await expectForbidden(page, path)
  }
})

test('students cannot self-elevate to owner or admin through direct API calls', async ({
  page,
}) => {
  const email = `roomi.e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.elevate@gmail.com`
  const user = await createTestUser({ email, role: 'student', fullName: 'Ananya Krishnan' })
  createdUserIds.push(user.id)

  // Sign in directly against Supabase Auth to obtain the student's own JWT.
  const { data: authData, error: authError } = await anonClient().auth.signInWithPassword({
    email,
    password: TEST_PASSWORD,
  })
  expect(authError).toBeNull()
  const accessToken = authData.session?.access_token
  expect(accessToken).toBeTruthy()
  const studentApi = anonClient(accessToken)

  // 1. Direct REST update of profiles.role must be blocked by the guard trigger.
  const ownerUpdate = await studentApi
    .from('profiles')
    .update({ role: 'owner' })
    .eq('id', user.id)
    .select('role')
  expect(ownerUpdate.error).not.toBeNull()
  expect(await getProfileRole(user.id)).toBe('student')

  const adminUpdate = await studentApi
    .from('profiles')
    .update({ role: 'admin' })
    .eq('id', user.id)
    .select('role')
  expect(adminUpdate.error).not.toBeNull()
  expect(await getProfileRole(user.id)).toBe('student')

  // 2. The service-role-only signup RPC is not executable by students or anon.
  const rpcOwner = await studentApi.rpc('apply_signup_role_request', {
    p_user_id: user.id,
    p_requested_role: 'owner',
  })
  expect(rpcOwner.error).not.toBeNull()
  expect(await getProfileRole(user.id)).toBe('student')

  const rpcAdmin = await studentApi.rpc('apply_signup_role_request', {
    p_user_id: user.id,
    p_requested_role: 'admin',
  })
  expect(rpcAdmin.error).not.toBeNull()
  expect(await getProfileRole(user.id)).toBe('student')

  const anonRpc = await anonClient().rpc('apply_signup_role_request', {
    p_user_id: user.id,
    p_requested_role: 'owner',
  })
  expect(anonRpc.error).not.toBeNull()
  expect(await getProfileRole(user.id)).toBe('student')

  // 3. The service-role-only set_user_role RPC is likewise unavailable.
  const setRole = await studentApi.rpc('set_user_role', {
    p_actor_id: user.id,
    p_user_id: user.id,
    p_new_role: 'admin',
  })
  expect(setRole.error).not.toBeNull()
  expect(await getProfileRole(user.id)).toBe('student')

  // 4. Stamping role/admin claims into user_metadata must not grant access:
  // the app only ever reads the role from public.profiles. The auth-js helper
  // client has no stored session, so call the GoTrue user endpoint directly
  // with the student's JWT.
  const metadataResponse = await fetch(`${requireEnv('NEXT_PUBLIC_SUPABASE_URL')}/auth/v1/user`, {
    method: 'PUT',
    headers: {
      apikey: requireEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ data: { role: 'admin', role_request: 'admin' } }),
  })
  expect(metadataResponse.ok).toBe(true)
  const refreshed = await adminClient().auth.admin.getUserById(user.id)
  expect(refreshed.data.user?.user_metadata).toMatchObject({ role: 'admin' })
  expect(await getProfileRole(user.id)).toBe('student')

  await signIn(page, email, TEST_PASSWORD)
  await expect(page).toHaveURL(/\/student$/)
  await expectForbidden(page, '/admin')
  await expectForbidden(page, '/owner')
  await expectForbidden(page, '/add-listing')
})

test('signup rejects a tampered admin role request', async ({ page }) => {
  const email = `roomi.e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tamper@gmail.com`
  try {
    await page.goto('/signup')
    await page.getByLabel('Full name').fill('Meera Subramanian')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password', { exact: true }).fill(TEST_PASSWORD)
    await page.locator('#signup-terms').check()

    // Replace the radio value with "admin" behind the UI's back.
    await page.evaluate(() => {
      const form = document.querySelector<HTMLFormElement>('form:has(#signup-email)')
      if (!form) throw new Error('signup form not found')
      for (const radio of Array.from(form.querySelectorAll<HTMLInputElement>('input[name="roleRequest"]'))) {
        radio.checked = false
      }
      const injected = document.createElement('input')
      injected.type = 'radio'
      injected.name = 'roleRequest'
      injected.value = 'admin'
      injected.checked = true
      injected.id = 'tampered-role'
      form.appendChild(injected)
    })
    await page.getByRole('button', { name: 'Create account' }).click()

    await expect(page.locator('form [role="alert"]').first()).toContainText(
      'Please fix the highlighted fields.',
    )
    await expect(page.getByText('Choose student or owner.')).toBeVisible()
    await expect(page).toHaveURL(/\/signup$/)
    expect(await findAuthUser(email)).toBeNull()
  } finally {
    await deleteUserByEmail(email)
  }
})
