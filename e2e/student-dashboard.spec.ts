import { adminClient } from './helpers/supabase'
import {
  TEST_PASSWORD,
  createTestUser,
  deleteUser,
  getActiveCollege,
} from './helpers/users'
import { expect, signIn, test } from './fixtures'

const createdUserIds: string[] = []

test.afterEach(async () => {
  while (createdUserIds.length > 0) {
    const id = createdUserIds.pop()
    if (id) await deleteUser(id)
  }
})

function formatRent(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

test('student saves two approved rooms and compares them side by side', async ({ page }) => {
  const stamp = `${Date.now()}.${Math.random().toString(36).slice(2, 8)}`
  const owner = await createTestUser({
    email: `roomi.e2e.${stamp}.owner@gmail.com`,
    role: 'owner',
    fullName: 'Lakshmi Narayanan',
  })
  createdUserIds.push(owner.id)
  const student = await createTestUser({
    email: `roomi.e2e.${stamp}.student@gmail.com`,
    role: 'student',
    fullName: 'Ananya Krishnan',
  })
  createdUserIds.push(student.id)

  const admin = adminClient()
  const college = await getActiveCollege()

  const baseListing = {
    owner_id: owner.id,
    college_id: college.id,
    description:
      'Bright, airy room near campus with reliable water supply, covered parking and a quiet study desk.',
    type: 'PG',
    gender: 'Mixed',
    address: '12, Temple Street, Ramapuram, Chennai 600089',
    area: 'Ramapuram',
    latitude: 13.0331,
    longitude: 80.1789,
    occupancy: ['Single', 'Double'],
    status: 'approved',
    is_available: true,
    is_verified: false,
    is_featured: false,
    is_demo: false,
    wifi: true,
    food: true,
    laundry: true,
  } as const

  const firstTitle = `[E2E] Palm Grove single room ${stamp.slice(-6)}`
  const secondTitle = `[E2E] Mango Tree double room ${stamp.slice(-6)}`

  const { data: firstListing, error: firstError } = await admin
    .from('listings')
    .insert({
      ...baseListing,
      title: firstTitle,
      monthly_rent: 9500,
      deposit: 19000,
      ac: false,
    })
    .select('id')
    .single<{ id: string }>()
  expect(firstError).toBeNull()

  const { data: secondListing, error: secondError } = await admin
    .from('listings')
    .insert({
      ...baseListing,
      title: secondTitle,
      description:
        'Spacious double-sharing room with a balcony, hot water, high-speed Wi-Fi and meals included.',
      monthly_rent: 12300,
      deposit: 24000,
      wifi: true,
      food: true,
      ac: true,
    })
    .select('id')
    .single<{ id: string }>()
  expect(secondError).toBeNull()

  await signIn(page, student.email, TEST_PASSWORD)
  await expect(page).toHaveURL(/\/student$/)
  await expect(page.getByRole('navigation', { name: 'Student dashboard navigation' })).toBeVisible()

  for (const [listing, title] of [
    [firstListing!, firstTitle],
    [secondListing!, secondTitle],
  ] as const) {
    await page.goto(`/listings/${listing.id}`)
    const saveButton = page.getByRole('button', { name: `Save ${title}` })
    await expect(saveButton).toBeVisible()
    await expect(saveButton).toHaveAttribute('aria-pressed', 'false')
    await saveButton.click()
    const savedButton = page.getByRole('button', {
      name: `Remove ${title} from saved rooms`,
    })
    await expect(savedButton).toHaveAttribute('aria-pressed', 'true')
    await expect(savedButton).toBeEnabled()
  }

  await page.goto('/student/saved')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Your shortlist, side by side.')
  await expect(page.getByRole('heading', { name: '2 saved rooms' })).toBeVisible()
  await expect(page.getByRole('link', { name: firstTitle })).toBeVisible()
  await expect(page.getByRole('link', { name: secondTitle })).toBeVisible()

  const compareCheckbox = (title: string) =>
    page.locator('fieldset label').filter({ hasText: title }).getByRole('checkbox')
  await compareCheckbox(firstTitle).check()
  await compareCheckbox(secondTitle).check()

  const compareLink = page.getByRole('link', { name: 'Compare (2)' })
  await expect(compareLink).toBeVisible()
  await Promise.all([
    page.waitForURL(
      (url) =>
        url.pathname === '/student/saved' &&
        (url.searchParams.get('compare') ?? '').split(',').length === 2,
    ),
    compareLink.click(),
  ])

  const comparison = page.getByRole('region', { name: 'Room comparison table' })
  await expect(comparison).toBeVisible()
  await expect(comparison.getByRole('link', { name: firstTitle, exact: true })).toBeVisible()
  await expect(comparison.getByRole('link', { name: secondTitle, exact: true })).toBeVisible()
  for (const label of ['Monthly rent', 'Deposit', 'Distance', 'Amenities']) {
    await expect(comparison.getByRole('rowheader', { name: label, exact: true })).toBeVisible()
  }
  await expect(comparison).toContainText(formatRent(9500))
  await expect(comparison).toContainText(formatRent(12300))
  await expect(comparison).toContainText(formatRent(19000))
  await expect(comparison).toContainText(formatRent(24000))
  await expect(comparison).toContainText('Wi-Fi')
  await expect(comparison).toContainText('Food included')
  await expect(comparison).toContainText('Air conditioning')
})
