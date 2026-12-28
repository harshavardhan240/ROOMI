import { adminClient } from './helpers/supabase'
import { TEST_PASSWORD, createTestUser, deleteUser } from './helpers/users'
import { expect, signIn, test } from './fixtures'

const createdUserIds: string[] = []

test.afterEach(async () => {
  while (createdUserIds.length > 0) {
    const id = createdUserIds.pop()
    if (id) await deleteUser(id)
  }
})

test('owner adds a listing, sees it pending and marks it filled', async ({ page }) => {
  const stamp = `${Date.now()}.${Math.random().toString(36).slice(2, 8)}`
  const owner = await createTestUser({
    email: `roomi.e2e.${stamp}.owner@gmail.com`,
    role: 'owner',
    fullName: 'Lakshmi Narayanan',
  })
  createdUserIds.push(owner.id)

  const title = `[E2E] Sunrise PG near SRM gate ${stamp.slice(-6)}`
  const description =
    'Freshly painted single and double sharing rooms with 24x7 water, covered two-wheeler parking and a quiet study terrace, two minutes from the SRM Ramapuram campus gate.'

  await signIn(page, owner.email, TEST_PASSWORD)
  await expect(page).toHaveURL(/\/owner$/)
  await expect(page.getByRole('navigation', { name: 'Owner dashboard navigation' })).toBeVisible()

  await page.goto('/owner/listings/new')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Bring your room to campus.')

  // 1. Basics
  await page.getByLabel('Nearest college').selectOption({ index: 1 })
  await page.getByLabel('Listing title').fill(title)
  await page.getByLabel('Description').fill(description)
  await page.getByRole('button', { name: /Continue to Location pin/ }).click()

  // 2. Location pin
  await page.getByLabel('Full address').fill('12, Temple Street, Ramapuram, Chennai 600089')
  await page.getByLabel('Area', { exact: true }).fill('Ramapuram')
  await page
    .getByLabel('Google Maps link (optional)')
    .fill('https://www.google.com/maps/@13.0358,80.1770,17z')
  await page.getByRole('button', { name: /Fill coordinates from Maps link/ }).click()
  await expect(page.getByLabel('Latitude')).toHaveValue('13.0358')
  await expect(page.getByLabel('Longitude')).toHaveValue('80.177')
  await page.getByRole('button', { name: /Continue to Rent & deposit/ }).click()

  // 3. Rent & deposit
  await page.getByLabel('Monthly rent (₹)').fill('9500')
  await page.getByLabel('Security deposit (₹)').fill('19000')
  await page.getByLabel('Total beds or rooms').fill('3')
  await page.getByRole('checkbox', { name: 'Single', exact: true }).check()
  await page.getByRole('button', { name: /Continue to Amenities/ }).click()

  // 4. Amenities
  await page.getByRole('checkbox', { name: 'Wi-Fi', exact: true }).check()
  await page.getByRole('checkbox', { name: 'Food included', exact: true }).check()
  await page.getByRole('button', { name: /Continue to House rules/ }).click()

  // 5. House rules
  await page
    .getByLabel('House rules (optional)')
    .fill('Gate closes at 10:30 pm. No smoking inside. Visitors are welcome in the common area.')
  await page.getByRole('button', { name: /Continue to Photos/ }).click()

  // 6. Photos (optional for this flow)
  await page.getByRole('button', { name: /Continue to Surroundings/ }).click()

  // 7. Surroundings
  await page.getByRole('button', { name: 'Near campus gate', exact: true }).click()
  await page.getByLabel('Add a custom nearby place').fill('SRM main gate')
  await page.getByRole('button', { name: 'Add tag', exact: true }).click()
  await page.getByRole('button', { name: /Continue to Review & submit/ }).click()

  // 8. Review & submit
  await expect(page.getByRole('heading', { name: 'Review & submit' })).toBeVisible()
  await Promise.all([
    page.waitForURL(
      (url) => url.pathname === '/owner/listings' && url.searchParams.get('submitted') === '1',
    ),
    page.getByRole('button', { name: 'Submit for review', exact: true }).click(),
  ])
  await expect(
    page.getByText(
      'Listing submitted for review. Roomi will check it before it becomes visible to students.',
    ),
  ).toBeVisible()

  const admin = adminClient()
  const { data: created, error: createdError } = await admin
    .from('listings')
    .select(
      'id, status, total_beds, vacant_beds, surroundings, wifi, food, monthly_rent, deposit, latitude, longitude, area',
    )
    .eq('owner_id', owner.id)
    .eq('title', title)
    .single<{
      id: string
      status: string
      total_beds: number
      vacant_beds: number
      surroundings: string[]
      wifi: boolean
      food: boolean
      monthly_rent: number
      deposit: number
      latitude: number
      longitude: number
      area: string
    }>()
  expect(createdError).toBeNull()
  expect(created).toMatchObject({
    status: 'pending',
    total_beds: 3,
    vacant_beds: 3,
    wifi: true,
    food: true,
    monthly_rent: 9500,
    deposit: 19000,
    latitude: 13.0358,
    longitude: 80.177,
    area: 'Ramapuram',
  })
  expect(created!.surroundings).toEqual(expect.arrayContaining(['Near campus gate', 'SRM main gate']))

  // Owner sees the pending status and vacancy tracking on the edit screen.
  await page.goto(`/owner/listings/${created!.id}`)
  await expect(page.getByText('In review', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Vacancy tracking' })).toBeVisible()
  await expect(page.getByText(/3 of 3 beds vacant right now/)).toBeVisible()

  await page.getByRole('radio', { name: /found through the platform/i }).check()
  page.once('dialog', (dialog) => dialog.accept())
  await Promise.all([
    page.waitForURL(
      (url) =>
        url.pathname === `/owner/listings/${created!.id}` && url.searchParams.get('notice') === 'filled',
    ),
    page.getByRole('button', { name: 'Mark listing filled', exact: true }).click(),
  ])
  await expect(
    page.getByText('Listing marked as filled and hidden from student search.'),
  ).toBeVisible()

  const { data: filled, error: filledError } = await admin
    .from('listings')
    .select('vacant_beds, is_available, filled_via_platform')
    .eq('id', created!.id)
    .single<{ vacant_beds: number; is_available: boolean; filled_via_platform: boolean }>()
  expect(filledError).toBeNull()
  expect(filled).toEqual({ vacant_beds: 0, is_available: false, filled_via_platform: true })
})
