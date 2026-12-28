import { adminClient } from './helpers/supabase'
import { requireEnv } from './helpers/env'
import {
  TEST_PASSWORD,
  createTestUser,
  deleteUser,
  deleteUserByEmail,
  findAuthUser,
  getActiveCollege,
} from './helpers/users'
import { expect, fillLogin, signIn, signOutViaMenu, submitLogin, test } from './fixtures'

const createdUserIds: string[] = []

test.afterEach(async () => {
  while (createdUserIds.length > 0) {
    const id = createdUserIds.pop()
    if (id) await deleteUser(id)
  }
})

test('signup → verify email → onboarding → dashboard → logout', async ({ page }) => {
  const email = `roomi.e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.signup@gmail.com`
  const fullName = 'Meera Subramanian'
  const admin = adminClient()

  try {
    await page.goto('/signup')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('A room that feels like')
    await page.getByLabel('Full name').fill(fullName)
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password', { exact: true }).fill(TEST_PASSWORD)
    await page.locator('#signup-terms').check()
    await page.getByRole('button', { name: 'Create account' }).click()

    // The signup action redirects to /verify-email once Supabase accepts the
    // signup. Staging's built-in mailer is capped at two emails per hour; when
    // that cap is hit the app must show its honest rate-limit message instead
    // of failing silently.
    await page.waitForFunction(
      () =>
        location.pathname === '/verify-email' ||
        document.body.innerText.includes('Too many emails have been sent right now'),
      undefined,
      { timeout: 60_000 },
    )
    const landedOnVerify = await page.evaluate(() => location.pathname === '/verify-email')

    if (landedOnVerify) {
      await expect(page).toHaveURL(/\/verify-email\?email=/)
      await expect(page.getByText(email)).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Verify your email' })).toBeVisible()
    } else {
      // Mail cap reached: provision the same unconfirmed account the signup
      // would have created (the admin API sends no email) so the verification,
      // onboarding and logout half of the journey can still be exercised.
      test.info().annotations.push({
        type: 'note',
        description: 'Supabase staging email cap reached; account provisioned via admin API.',
      })
      const { error } = await admin.auth.admin.createUser({
        email,
        password: TEST_PASSWORD,
        email_confirm: false,
        user_metadata: { full_name: fullName },
      })
      expect(error).toBeNull()
    }

    const authUser = await findAuthUser(email)
    expect(authUser, 'signup should create an auth user').not.toBeNull()
    expect(authUser?.email_confirmed_at ?? null).toBeNull()

    const { data: profile, error: profileError } = await admin
      .from('profiles')
      .select('role, full_name')
      .eq('id', authUser!.id)
      .single<{ role: string; full_name: string }>()
    expect(profileError).toBeNull()
    expect(profile).toEqual({ role: 'student', full_name: fullName })

    // Simulate opening the verification link from the email. generateLink
    // produces the same signup token without sending mail.
    const { data: linkData, error: linkError } = await admin.auth.admin.generateLink({
      type: 'signup',
      email,
      password: TEST_PASSWORD,
    })
    expect(linkError).toBeNull()
    const tokenHash = linkData?.properties?.hashed_token
    expect(tokenHash).toBeTruthy()

    await page.goto(`/auth/confirm?token_hash=${encodeURIComponent(tokenHash!)}&type=signup`)
    await page.waitForURL((url) => url.pathname === '/onboarding')

    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Tell us a little about yourself',
    )
    await expect(page.getByLabel('Full name')).toHaveValue(fullName)

    const college = await getActiveCollege()
    await page.getByLabel('Mobile number').fill('98765 43210')
    await page.getByLabel('College').selectOption(college.id)
    await page.getByLabel('Year of study').selectOption('2nd Year')
    await page.getByLabel('Branch or department').fill('Computer Science')
    await page.getByRole('button', { name: 'Finish setup' }).click()
    await page.waitForURL(
      (url) => url.pathname === '/student' && url.searchParams.get('onboarded') === '1',
    )
    await expect(page.getByText('Welcome to Roomi. Your student workspace is ready.')).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Find your next room, Meera.',
    )

    const { data: updated, error: updateError } = await admin
      .from('profiles')
      .select('phone, college_id, college_year, branch')
      .eq('id', authUser!.id)
      .single<{
        phone: string | null
        college_id: string | null
        college_year: string | null
        branch: string | null
      }>()
    expect(updateError).toBeNull()
    expect(updated).toEqual({
      phone: '+919876543210',
      college_id: college.id,
      college_year: '2nd Year',
      branch: 'Computer Science',
    })

    await signOutViaMenu(page)
    await page.goto('/dashboard')
    await page.waitForURL(
      (url) => url.pathname === '/login' && url.searchParams.get('next') === '/dashboard',
    )
  } finally {
    await deleteUserByEmail(email)
  }
})

test('owners complete onboarding after signing in with details missing', async ({ page }) => {
  const email = `roomi.e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.owner@gmail.com`
  const user = await createTestUser({
    email,
    role: 'owner',
    complete: false,
    fullName: 'Owner Onboarding',
  })
  createdUserIds.push(user.id)

  await page.goto('/login')
  await fillLogin(page, email, TEST_PASSWORD)
  await Promise.all([
    page.waitForURL((url) => url.pathname === '/onboarding'),
    submitLogin(page),
  ])

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Tell us about your PG.')
  await expect(page.getByLabel('Full name')).toHaveValue('Owner Onboarding')

  // New OAuth accounts arrive with ?welcome=1 from /auth/callback.
  await page.goto('/onboarding?welcome=1')
  await expect(
    page.getByText('Welcome to Roomi. Your new account is ready — finish setting it up below.'),
  ).toBeVisible()

  await page.getByLabel('Mobile number').fill('98765 43210')
  await page.getByLabel('PG or business name').fill('Moonlight Residency')
  await page.getByLabel('Property area').fill('Ramapuram')
  await page.getByLabel('Rooms or properties').fill('12')
  await page.getByRole('button', { name: 'Finish owner setup' }).click()
  await page.waitForURL(
    (url) => url.pathname === '/owner' && url.searchParams.get('onboarded') === '1',
  )
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Your rooms, at a glance.')
  await expect(page.getByText('Welcome to Roomi. Your owner workspace is ready.')).toBeVisible()

  const { data, error } = await adminClient()
    .from('profiles')
    .select('role, phone, business_name, property_area, property_count')
    .eq('id', user.id)
    .single()
  expect(error).toBeNull()
  expect(data).toEqual({
    role: 'owner',
    phone: '+919876543210',
    business_name: 'Moonlight Residency',
    property_area: 'Ramapuram',
    property_count: 12,
  })
})

test('signup validates on the server when browser validation is bypassed', async ({ page }) => {
  const email = `roomi.e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.invalid@gmail.com`
  try {
    await page.goto('/signup')
    await page.getByLabel('Full name').fill('Meera Subramanian')
    await page.getByLabel('Password', { exact: true }).fill(TEST_PASSWORD)
    await page.locator('#signup-terms').check()
    // Bypass native email validation to exercise the server-side Zod schema.
    await page.evaluate(() => {
      const input = document.querySelector<HTMLInputElement>('#signup-email')
      if (input) {
        input.type = 'text'
        input.removeAttribute('required')
        input.value = 'not-an-email'
        input.dispatchEvent(new Event('input', { bubbles: true }))
      }
    })
    await page.getByRole('button', { name: 'Create account' }).click()

    await expect(page.locator('form [role="alert"]').first()).toContainText(
      'Please fix the highlighted fields.',
    )
    await expect(page.getByText('Enter a valid email address.')).toBeVisible()
    await expect(page).toHaveURL(/\/signup$/)
    expect(await findAuthUser(email)).toBeNull()
  } finally {
    await deleteUserByEmail(email)
  }
})

test('login lands on the requested protected page', async ({ page }) => {
  const email = `roomi.e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.next@gmail.com`
  const user = await createTestUser({ email, role: 'student' })
  createdUserIds.push(user.id)

  await page.goto('/saved')
  await page.waitForURL((url) => url.pathname === '/login' && url.searchParams.get('next') === '/saved')

  await fillLogin(page, email, TEST_PASSWORD)
  await Promise.all([
    page.waitForURL((url) => url.pathname === '/student/saved'),
    submitLogin(page),
  ])
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Your shortlist, side by side.',
  )
})

test('open redirect attempts in the next parameter fall back to the role home', async ({
  page,
}) => {
  const email = `roomi.e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.redirect@gmail.com`
  const user = await createTestUser({ email, role: 'student' })
  createdUserIds.push(user.id)

  for (const malicious of ['//evil.example/phish', 'https://evil.example/phish', '/\\evil.example']) {
    await page.goto(`/login?next=${encodeURIComponent(malicious)}`)
    await fillLogin(page, email, TEST_PASSWORD)
    await Promise.all([
      page.waitForURL((url) => url.origin === 'http://localhost:3000' && url.pathname === '/student'),
      submitLogin(page),
    ])
    await page.getByRole('button', { name: /^Account menu for/ }).click()
    await page.getByRole('menuitem', { name: 'Sign out' }).click()
    await page.waitForURL((url) => url.pathname === '/')
  }
})

test('wrong password shows an error and does not start a session', async ({ page }) => {
  const email = `roomi.e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.wrong@gmail.com`
  const user = await createTestUser({ email, role: 'student' })
  createdUserIds.push(user.id)

  await page.goto('/login')
  await fillLogin(page, email, 'WrongPass123')
  await submitLogin(page)

  await expect(page.locator('form [role="alert"]').first()).toContainText(
    'Email or password is incorrect.',
  )
  await expect(page).toHaveURL(/\/login$/)

  await page.goto('/dashboard')
  await page.waitForURL(
    (url) => url.pathname === '/login' && url.searchParams.get('next') === '/dashboard',
  )
})

test('Google sign-in stays in the app when the provider is disabled', async ({ page }) => {
  const response = await fetch(`${requireEnv('NEXT_PUBLIC_SUPABASE_URL')}/auth/v1/settings`, {
    headers: { apikey: requireEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY') },
  })
  const settings = (await response.json()) as { external?: Record<string, boolean> }
  test.skip(
    settings.external?.google === true,
    'Google is enabled in this Supabase project; the disabled-provider path does not apply.',
  )

  await page.goto('/login')
  await page.getByRole('button', { name: 'Continue with Google' }).click()
  await expect(
    page.getByText('Google sign-in is not available right now. Use email and password instead.'),
  ).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
})

test('login and logout via the account menu', async ({ page }) => {
  const email = `roomi.e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.logout@gmail.com`
  const user = await createTestUser({ email, role: 'student', fullName: 'Ananya Krishnan' })
  createdUserIds.push(user.id)

  await signIn(page, email, TEST_PASSWORD)
  await expect(page).toHaveURL(/\/student$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Find your next room, Ananya.',
  )

  await signOutViaMenu(page)
  await page.goto('/dashboard')
  await page.waitForURL(
    (url) => url.pathname === '/login' && url.searchParams.get('next') === '/dashboard',
  )
})

test('every protected route redirects signed-out visitors to login', async ({ page }) => {
  const routes = [
    '/dashboard',
    '/saved',
    '/chat',
    '/profile',
    '/add-listing',
    '/admin',
    '/admin/listings',
    '/onboarding',
    '/student',
    '/student/saved',
    '/owner',
    '/owner/listings',
    '/owner/listings/new',
  ]
  for (const route of routes) {
    await page.goto(route)
    await page.waitForURL(
      (url) => url.pathname === '/login' && url.searchParams.get('next') === route,
    )
    await expect(page.getByRole('heading', { level: 2, name: 'Sign in' })).toBeVisible()
  }
})

test('change password from profile and delete account with typed confirmation', async ({
  page,
}) => {
  const email = `roomi.e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.settings@gmail.com`
  const newPassword = 'NewRoomiPass456!'
  const user = await createTestUser({ email, role: 'student', fullName: 'Ananya Krishnan' })
  createdUserIds.push(user.id)

  await signIn(page, email, TEST_PASSWORD)
  await expect(page).toHaveURL(/\/student$/)
  await page.goto('/profile')
  await page.waitForURL((url) => url.pathname === '/student/profile')

  // Profile password change is direct: current password + new password, no email code.
  await expect(page.getByRole('heading', { name: 'Change password' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Email me a code' })).toHaveCount(0)

  await page.getByLabel('Current password', { exact: true }).fill('WrongPass123!')
  await page.getByLabel('New password', { exact: true }).fill(newPassword)
  await page.getByLabel('Confirm new password').fill(newPassword)
  await page.getByRole('button', { name: 'Update password' }).click()
  await expect(page.getByText('Your current password is not right.')).toBeVisible()

  await page.getByLabel('Current password', { exact: true }).fill(TEST_PASSWORD)
  await page.getByLabel('New password', { exact: true }).fill(newPassword)
  await page.getByLabel('Confirm new password').fill(newPassword)
  await page.getByRole('button', { name: 'Update password' }).click()
  await expect(page.getByText('Password updated. Other sessions have been signed out.')).toBeVisible()
  await expect(page).toHaveURL(/\/student\/profile$/)

  await signOutViaMenu(page)

  // The old password must no longer work.
  await page.goto('/login')
  await fillLogin(page, email, TEST_PASSWORD)
  await submitLogin(page)
  await expect(page.locator('form [role="alert"]').first()).toContainText(
    'Email or password is incorrect.',
  )

  await page.goto('/login')
  await fillLogin(page, email, newPassword)
  await Promise.all([
    page.waitForURL((url) => url.pathname === '/student'),
    submitLogin(page),
  ])

  await page.goto('/student/profile')
  const deleteButton = page.getByRole('button', { name: 'Delete my account' })
  const confirmation = page.getByLabel('Type DELETE to confirm')
  await expect(deleteButton).toBeDisabled()
  await confirmation.fill('delete')
  await expect(deleteButton).toBeDisabled()
  await confirmation.fill('DELETE')
  await expect(deleteButton).toBeEnabled()

  await Promise.all([
    page.waitForURL((url) => url.pathname === '/' && url.searchParams.get('account') === 'deleted'),
    deleteButton.click(),
  ])
  await expect(
    page.getByText('Your Roomi account and its data have been deleted.'),
  ).toBeVisible()
  expect(await findAuthUser(email)).toBeNull()

  await page.goto('/dashboard')
  await page.waitForURL(
    (url) => url.pathname === '/login' && url.searchParams.get('next') === '/dashboard',
  )
})

test('forgot password with emailed one-time code', async ({ page }) => {
  const email = `roomi.e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.forgot@gmail.com`
  const newPassword = 'NewRoomiPass789!'
  const user = await createTestUser({ email, role: 'student', fullName: 'Ananya Krishnan' })
  createdUserIds.push(user.id)

  await page.goto('/forgot-password')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Forgot your password')
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Send code' }).click()

  // Either the email was accepted and we landed on the verify step, or
  // staging's email cap was hit and the app shows its honest rate-limit error.
  await page.waitForFunction(
    () =>
      location.pathname === '/forgot-password/verify' ||
      document.body.innerText.includes('Too many emails have been sent right now'),
    undefined,
    { timeout: 60_000 },
  )
  const landedOnVerify = await page.evaluate(() => location.pathname === '/forgot-password/verify')
  if (!landedOnVerify) {
    test.info().annotations.push({
      type: 'note',
      description: 'Supabase staging email cap reached; continuing with a generated recovery code.',
    })
    await page.context().addCookies([
      { name: 'roomi_password_reset_email', value: email, url: 'http://localhost:3000' },
    ])
    await page.goto('/forgot-password/verify')
  }
  await expect(page).toHaveURL(/\/forgot-password\/verify/)
  await expect(page.getByRole('heading', { name: 'Enter your one-time code' })).toBeVisible()
  await expect(page.locator('strong', { hasText: email }).first()).toBeVisible()

  // generateLink returns the same numeric recovery code the email contains
  // without sending mail.
  const admin = adminClient()
  const { data: codeData, error: codeError } = await admin.auth.admin.generateLink({
    type: 'recovery',
    email,
  })
  expect(codeError).toBeNull()
  const code = codeData?.properties?.email_otp
  expect(code).toBeTruthy()

  await page.getByLabel('One-time code').fill(code!)
  await Promise.all([
    page.waitForURL((url) => url.pathname === '/reset-password'),
    page.getByRole('button', { name: 'Verify code' }).click(),
  ])

  await page.getByLabel('New password', { exact: true }).fill(newPassword)
  await page.getByLabel('Confirm new password').fill(newPassword)
  await Promise.all([
    page.waitForURL(
      (url) => url.pathname === '/login' && url.searchParams.get('notice') === 'password-updated',
    ),
    page.getByRole('button', { name: 'Update password' }).click(),
  ])
  await expect(
    page.getByText('Password updated. Sign in with your new password to continue.'),
  ).toBeVisible()

  // The old password must no longer work; the new one must.
  await page.goto('/login')
  await fillLogin(page, email, TEST_PASSWORD)
  await submitLogin(page)
  await expect(page.locator('form [role="alert"]').first()).toContainText(
    'Email or password is incorrect.',
  )

  await page.goto('/login')
  await fillLogin(page, email, newPassword)
  await Promise.all([
    page.waitForURL((url) => url.pathname === '/student'),
    submitLogin(page),
  ])
})
