import type { Page } from '@playwright/test'

import { expect, fillLogin, signIn, signOutViaMenu, submitLogin, test } from './fixtures'
import { requireEnv } from './helpers/env'
import { adminClient } from './helpers/supabase'
import {
  TEST_PASSWORD,
  createTestUser,
  deleteUser,
  getActiveCollege,
} from './helpers/users'

const createdUserIds: string[] = []
const uploadedPhotoPaths: string[] = []

// 1x1 transparent PNG, small enough to inline and valid for the storage bucket.
const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=',
  'base64',
)

function makeStamp() {
  return `${Date.now()}.${Math.random().toString(36).slice(2, 8)}`
}

async function createListing(
  ownerId: string,
  collegeId: string,
  overrides: Record<string, unknown> = {},
) {
  const { data, error } = await adminClient()
    .from('listings')
    .insert({
      owner_id: ownerId,
      college_id: collegeId,
      title: '[E2E] Palm Grove PG',
      description:
        'Freshly painted double-sharing rooms near SRM Ramapuram with Wi-Fi, meals and a quiet study terrace.',
      type: 'PG',
      gender: 'Mixed',
      address: '12, Temple Street, Ramapuram, Chennai 600089',
      area: 'Ramapuram',
      latitude: 13.0331,
      longitude: 80.1789,
      monthly_rent: 9500,
      deposit: 19000,
      occupancy: ['Double'],
      status: 'approved',
      is_available: true,
      is_verified: false,
      is_featured: false,
      is_demo: false,
      total_beds: 4,
      vacant_beds: 2,
      wifi: true,
      food: true,
      ...overrides,
    })
    .select('id, title')
    .single<{ id: string; title: string }>()

  expect(error).toBeNull()
  if (!data) throw new Error('Could not seed listing fixture')
  return data
}

async function uploadListingPhoto(
  ownerId: string,
  listingId: string,
  fileName: string,
  displayOrder: number,
) {
  const admin = adminClient()
  const path = `${ownerId}/${fileName}`
  const { error: uploadError } = await admin.storage
    .from('listing-photos')
    .upload(path, TINY_PNG, { contentType: 'image/png', upsert: true })
  expect(uploadError).toBeNull()
  uploadedPhotoPaths.push(path)

  const { error: rowError } = await admin.from('listing_photos').insert({
    listing_id: listingId,
    path,
    display_order: displayOrder,
  })
  expect(rowError).toBeNull()
  return path
}

function publicPhotoUrl(path: string) {
  const base = requireEnv('NEXT_PUBLIC_SUPABASE_URL').replace(/\/+$/, '')
  const encoded = path
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/')
  return `${base}/storage/v1/object/public/listing-photos/${encoded}`
}

function trackConsoleErrors(page: Page) {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  return errors
}

function readListingJsonLd(html: string): Record<string, unknown> {
  const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  for (const match of scripts) {
    const parsed = JSON.parse(match[1]!) as Record<string, unknown>
    if (parsed.offers && typeof parsed.offers === 'object') return parsed
  }
  throw new Error('Listing JSON-LD was not found in the SSR HTML')
}

function expectNoSecrets(text: string, secrets: string[], label: string) {
  for (const secret of secrets) {
    expect(text, `${label} leaked ${secret}`).not.toContain(secret)
  }
}

test.afterEach(async () => {
  const admin = adminClient()
  if (uploadedPhotoPaths.length > 0) {
    await admin.storage
      .from('listing-photos')
      .remove(uploadedPhotoPaths.splice(0))
      .catch(() => undefined)
  }
  while (createdUserIds.length > 0) {
    const id = createdUserIds.pop()
    if (id) await deleteUser(id)
  }
})

test('listing detail renders gallery, SEO/JSON-LD, privacy, unavailable state and 404s', async ({
  page,
  request,
}) => {
  const stamp = makeStamp()
  const random = stamp.split('.')[1]!
  const owner = await createTestUser({
    email: `roomi.e2e.${stamp}.owner@gmail.com`,
    role: 'owner',
    fullName: 'Lakshmi Narayanan',
  })
  createdUserIds.push(owner.id)
  const college = await getActiveCollege()

  const title = `[E2E] Palm Grove PG ${random}`
  const description =
    'Freshly painted double-sharing rooms near SRM Ramapuram with Wi-Fi, meals and a quiet study terrace.'
  const listing = await createListing(owner.id, college.id, {
    title,
    description,
    gender: 'Girls',
    is_featured: true,
    is_verified: true,
    ac: true,
    surroundings: ['SRM Ramapuram', 'Bus stop'],
  })
  const firstPath = await uploadListingPhoto(owner.id, listing.id, `${stamp}-one.png`, 1)
  const secondPath = await uploadListingPhoto(owner.id, listing.id, `${stamp}-two.png`, 2)
  const firstPhotoUrl = publicPhotoUrl(firstPath)
  const secondPhotoUrl = publicPhotoUrl(secondPath)

  const closedTitle = `[E2E] Closed room ${random}`
  const closed = await createListing(owner.id, college.id, {
    title: closedTitle,
    type: 'Room',
    gender: 'Boys',
    is_available: false,
    vacant_beds: 0,
    total_beds: 1,
  })

  const pending = await createListing(owner.id, college.id, {
    title: `[E2E] Pending room ${random}`,
    status: 'pending',
  })
  const deleted = await createListing(owner.id, college.id, {
    title: `[E2E] Deleted room ${random}`,
  })
  const { error: deleteError } = await adminClient().from('listings').delete().eq('id', deleted.id)
  expect(deleteError).toBeNull()

  const consoleErrors = trackConsoleErrors(page)
  const ownerSecrets = [owner.email, 'Lakshmi Narayanan', '+919876543210', '9876543210']

  // --- Public listing with photos -----------------------------------------
  const response = await page.goto(`/listings/${listing.id}`)
  expect(response?.status()).toBe(200)
  const html = await response!.text()
  const origin = new URL(page.url()).origin
  const canonical = `${origin}/listings/${listing.id}`

  await expect(page).toHaveTitle(`${title} in Ramapuram · Roomi`)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical)
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /PG in Ramapuram, Chennai from ₹9,500\/month\./,
  )
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    `${title} in Ramapuram`,
  )
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical)
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', firstPhotoUrl)
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    'content',
    'summary_large_image',
  )
  await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute('content', firstPhotoUrl)

  const jsonLd = readListingJsonLd(html)
  expect(jsonLd['@context']).toBe('https://schema.org')
  expect(jsonLd['@type']).toEqual(['Product', 'Accommodation'])
  expect(jsonLd.name).toBe(title)
  expect(jsonLd.url).toBe(canonical)
  expect(jsonLd.image).toEqual([firstPhotoUrl, secondPhotoUrl])
  expect(jsonLd.offers).toMatchObject({
    price: 9500,
    priceCurrency: 'INR',
    availability: 'https://schema.org/InStock',
  })
  expect(jsonLd.address).toMatchObject({
    addressLocality: 'Ramapuram',
    addressRegion: 'Tamil Nadu',
    addressCountry: 'IN',
  })
  expect(jsonLd.amenityFeature).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ name: 'Wi-Fi', value: true }),
      expect.objectContaining({ name: 'Food included', value: true }),
      expect.objectContaining({ name: 'Air conditioning', value: true }),
    ]),
  )
  expect(jsonLd).not.toHaveProperty('aggregateRating')
  expect(html).not.toContain('"ownerId"')
  expectNoSecrets(html, ownerSecrets, 'logged-out listing SSR HTML')

  // Public API never carries owner contact details either.
  const apiResponse = await request.get('/api/listings')
  expect(apiResponse.status()).toBe(200)
  expectNoSecrets(await apiResponse.text(), ownerSecrets, '/api/listings response')

  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  await expect(page.getByText('₹9,500').first()).toBeVisible()
  await expect(page.getByText('Deposit ₹19,000')).toBeVisible()
  await expect(page.getByText(/\d+\.\d km from campus/).first()).toBeVisible()

  // Gallery: real photos, badges, rating chip, keyboard + thumbnail controls.
  const gallery = page.getByRole('group', { name: `Photos of ${title}` })
  await expect(
    gallery.getByRole('img', { name: `${title} — photo 1 of 2` }),
  ).toHaveAttribute('src', firstPhotoUrl)
  for (const badge of ['Featured', 'Verified', 'PG', 'Girls']) {
    await expect(gallery.getByText(badge, { exact: true })).toBeVisible()
  }
  await expect(gallery.getByText('New', { exact: true })).toBeVisible()

  await gallery.getByRole('button', { name: 'Next photo' }).click()
  await expect(gallery.getByRole('img', { name: `${title} — photo 2 of 2` })).toHaveAttribute(
    'src',
    secondPhotoUrl,
  )
  await expect(gallery.getByText('2 / 2', { exact: true })).toBeVisible()
  await expect(gallery.locator('[aria-live="polite"]')).toHaveText('Photo 2 of 2')

  const thumbOne = gallery.getByRole('button', { name: 'Show photo 1 of 2' })
  const thumbTwo = gallery.getByRole('button', { name: 'Show photo 2 of 2' })
  await thumbOne.focus()
  await page.keyboard.press('ArrowLeft')
  await expect(thumbOne).toBeFocused()
  await expect(thumbOne).toHaveAttribute('aria-current', 'true')
  await expect(gallery.getByRole('img', { name: `${title} — photo 1 of 2` })).toBeVisible()
  await page.keyboard.press('ArrowRight')
  await expect(thumbTwo).toBeFocused()
  await expect(thumbTwo).toHaveAttribute('aria-current', 'true')
  await expect(gallery.getByRole('img', { name: `${title} — photo 2 of 2` })).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(thumbOne).toBeFocused()
  await expect(thumbOne).toHaveAttribute('aria-current', 'true')
  await expect(gallery.getByRole('img', { name: `${title} — photo 1 of 2` })).toBeVisible()

  // Visitor heart + inquiry CTA both point to login with a return path.
  const nextParam = encodeURIComponent(`/listings/${listing.id}`)
  await expect(page.getByRole('link', { name: `Log in to save ${title}` })).toHaveAttribute(
    'href',
    `/login?next=${nextParam}`,
  )
  const loginCta = page.getByRole('link', { name: 'Sign in to inquire' })
  await expect(loginCta).toHaveAttribute('href', `/login?next=${nextParam}`)
  await loginCta.click()
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === '/login' && url.searchParams.get('next') === `/listings/${listing.id}`,
  )

  // --- Unavailable listing: artwork fallback, OutOfStock, inquiries closed ---
  const closedResponse = await page.goto(`/listings/${closed.id}`)
  expect(closedResponse?.status()).toBe(200)
  const closedHtml = await closedResponse!.text()
  await expect(page.getByRole('heading', { level: 1, name: closedTitle })).toBeVisible()
  const closedGallery = page.getByRole('group', { name: `Photos of ${closedTitle}` })
  await expect(
    closedGallery.getByRole('img', { name: `Illustration of ${closedTitle}` }),
  ).toBeVisible()
  await expect(closedGallery.getByText('Unavailable', { exact: true })).toBeVisible()
  await expect(closedGallery.getByText('Room', { exact: true })).toBeVisible()
  await expect(page.getByText('Currently unavailable', { exact: true })).toBeVisible()
  await expect(
    page.getByText(/This room is currently unavailable\. Inquiries are closed/),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send inquiry' })).toHaveCount(0)
  await expect(page.getByLabel('Message to owner')).toHaveCount(0)
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    `${origin}/opengraph-image`,
  )
  const closedJsonLd = readListingJsonLd(closedHtml)
  expect(closedJsonLd.offers).toMatchObject({
    availability: 'https://schema.org/OutOfStock',
  })
  expect(closedJsonLd.image).toEqual([`${origin}/opengraph-image`])

  expect(consoleErrors).toEqual([])

  // --- Friendly 404s for invalid, missing, pending and deleted ids ---------
  const notFoundPaths = [
    '/listings/not-a-uuid',
    '/listings/11111111-1111-4111-8111-111111111111',
    `/listings/${pending.id}`,
    `/listings/${deleted.id}`,
  ]
  for (const path of notFoundPaths) {
    const notFoundResponse = await page.goto(path)
    expect(notFoundResponse?.status(), path).toBe(404)
    await expect(page.getByRole('heading', { name: 'This room is no longer available.' })).toBeVisible()
    const main = page.locator('#main')
    await expect(main.getByRole('link', { name: 'Browse rooms' })).toHaveAttribute('href', '/listings')
    await expect(main.getByRole('link', { name: 'Back to Roomi' })).toHaveAttribute('href', '/')
  }
})

test('listing detail heart and inquiry CTA respect visitor, owner and student roles', async ({
  page,
}) => {
  const stamp = makeStamp()
  const random = stamp.split('.')[1]!
  const owner = await createTestUser({
    email: `roomi.e2e.${stamp}.listingowner@gmail.com`,
    role: 'owner',
    fullName: 'Lakshmi Narayanan',
  })
  createdUserIds.push(owner.id)
  const otherOwner = await createTestUser({
    email: `roomi.e2e.${stamp}.otherowner@gmail.com`,
    role: 'owner',
    fullName: 'Ravi Kumar',
  })
  createdUserIds.push(otherOwner.id)
  const student = await createTestUser({
    email: `roomi.e2e.${stamp}.student@gmail.com`,
    role: 'student',
    fullName: 'Ananya Krishnan',
  })
  createdUserIds.push(student.id)
  const college = await getActiveCollege()
  const admin = adminClient()

  const title = `[E2E] Heart and CTA room ${random}`
  const listing = await createListing(owner.id, college.id, { title })
  const otherTitle = `[E2E] Other owner room ${random}`
  const otherListing = await createListing(otherOwner.id, college.id, { title: otherTitle })
  const consoleErrors = trackConsoleErrors(page)

  // Visitor clicks the heart -> login -> returns to the listing as a student.
  await page.goto(`/listings/${listing.id}`)
  const nextParam = encodeURIComponent(`/listings/${listing.id}`)
  const heartLogin = page.getByRole('link', { name: `Log in to save ${title}` })
  await expect(heartLogin).toHaveAttribute('href', `/login?next=${nextParam}`)
  await heartLogin.click()
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === '/login' && url.searchParams.get('next') === `/listings/${listing.id}`,
  )
  await fillLogin(page, student.email, TEST_PASSWORD)
  await Promise.all([
    page.waitForURL((url) => url.pathname === `/listings/${listing.id}`),
    submitLogin(page),
  ])

  // Student can save/unsave with optimistic aria-pressed and persistence.
  const saveButton = page.getByRole('button', { name: `Save ${title}` })
  await expect(saveButton).toBeVisible()
  await expect(saveButton).toHaveAttribute('aria-pressed', 'false')
  await saveButton.click()
  const savedButton = page.getByRole('button', { name: `Remove ${title} from saved rooms` })
  await expect(savedButton).toHaveAttribute('aria-pressed', 'true')
  await expect
    .poll(async () => {
      const { count } = await admin
        .from('saved_listings')
        .select('user_id', { count: 'exact', head: true })
        .eq('user_id', student.id)
        .eq('listing_id', listing.id)
      return count
    })
    .toBe(1)

  await page.reload()
  await expect(page.getByRole('button', { name: `Remove ${title} from saved rooms` })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: `Remove ${title} from saved rooms` }).click()
  await expect(page.getByRole('button', { name: `Save ${title}` })).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await expect
    .poll(async () => {
      const { count } = await admin
        .from('saved_listings')
        .select('user_id', { count: 'exact', head: true })
        .eq('user_id', student.id)
        .eq('listing_id', listing.id)
      return count
    })
    .toBe(0)

  // Student sees the inquiry form, not a sent state yet.
  await expect(page.getByLabel('Message to owner')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send inquiry' })).toBeVisible()

  await signOutViaMenu(page)

  // Visitor on another owner's room: CTA login returns to that room.
  await page.goto(`/listings/${otherListing.id}`)
  await page.getByRole('link', { name: 'Sign in to inquire' }).click()
  await expect(page).toHaveURL(
    (url) =>
      url.pathname === '/login' &&
      url.searchParams.get('next') === `/listings/${otherListing.id}`,
  )
  await fillLogin(page, owner.email, TEST_PASSWORD)
  await Promise.all([
    page.waitForURL((url) => url.pathname === `/listings/${otherListing.id}`),
    submitLogin(page),
  ])

  // Owner viewing another owner's listing: save disabled, inquiries student-only.
  const disabledHeart = page.getByRole('button', {
    name: 'Only student accounts can save rooms',
  })
  await expect(disabledHeart).toBeVisible()
  await expect(disabledHeart).toBeDisabled()
  await expect(page.getByText('Inquiries are available to student accounts only.')).toBeVisible()
  await expect(page.getByLabel('Message to owner')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Send inquiry' })).toHaveCount(0)

  // Owner viewing their own listing gets owner management links instead of a form.
  await page.goto(`/listings/${listing.id}`)
  await expect(
    page.getByRole('button', { name: 'Only student accounts can save rooms' }),
  ).toBeDisabled()
  await expect(
    page.getByText('This is your listing. Students see the inquiry form here.'),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: 'Manage listing' })).toHaveAttribute(
    'href',
    `/owner/listings/${listing.id}`,
  )
  await expect(page.getByRole('link', { name: 'View inquiries' })).toHaveAttribute(
    'href',
    '/owner/inquiries',
  )
  await expect(page.getByRole('button', { name: 'Send inquiry' })).toHaveCount(0)
  await expect(page.getByLabel('Message to owner')).toHaveCount(0)

  expect(consoleErrors).toEqual([])
})

test('listing detail has no horizontal overflow at 360-1440 and no console errors', async ({
  page,
}) => {
  const stamp = makeStamp()
  const random = stamp.split('.')[1]!
  const owner = await createTestUser({
    email: `roomi.e2e.${stamp}.responsive@gmail.com`,
    role: 'owner',
    fullName: 'Lakshmi Narayanan',
  })
  createdUserIds.push(owner.id)
  const college = await getActiveCollege()
  const title = `[E2E] Responsive room ${random}`
  const listing = await createListing(owner.id, college.id, { title })
  const consoleErrors = trackConsoleErrors(page)

  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(`/listings/${listing.id}`)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    const overflow = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      body: document.body.scrollWidth - document.body.clientWidth,
    }))
    expect(overflow.document, `document overflow at ${width}px`).toBeLessThanOrEqual(0)
    expect(overflow.body, `body overflow at ${width}px`).toBeLessThanOrEqual(0)
  }

  expect(consoleErrors).toEqual([])
})

test('student inquiry sends once, notifies owner, and owner advances status', async ({
  page,
}) => {
  const stamp = makeStamp()
  const random = stamp.split('.')[1]!
  const owner = await createTestUser({
    email: `roomi.e2e.${stamp}.inquiryowner@gmail.com`,
    role: 'owner',
    fullName: 'Lakshmi Narayanan',
  })
  createdUserIds.push(owner.id)
  const student = await createTestUser({
    email: `roomi.e2e.${stamp}.inquirystudent@gmail.com`,
    role: 'student',
    fullName: 'Ananya Krishnan',
  })
  createdUserIds.push(student.id)
  const admin = adminClient()
  const { error: phoneError } = await admin
    .from('profiles')
    .update({ phone: '+919000012345' })
    .eq('id', student.id)
  expect(phoneError).toBeNull()

  const college = await getActiveCollege()
  const title = `[E2E] Inquiry room ${random}`
  const listing = await createListing(owner.id, college.id, {
    title,
    is_verified: true,
    wifi: true,
    food: true,
    laundry: true,
  })
  await uploadListingPhoto(owner.id, listing.id, `${stamp}-cover.png`, 1)

  const ownerSecrets = [owner.email, 'Lakshmi Narayanan', '+919876543210', '9876543210']
  const studentSecrets = [student.email, '+919000012345', '9000012345']
  const consoleErrors = trackConsoleErrors(page)

  // Capture every document/fetch/xhr payload during logged-out + student phases.
  let capturePrivate = true
  const capturedBodies: string[] = []
  const pendingCaptures: Array<Promise<void>> = []
  page.on('response', (response) => {
    if (!capturePrivate) return
    const resourceType = response.request().resourceType()
    if (!['document', 'fetch', 'xhr'].includes(resourceType)) return
    pendingCaptures.push(
      response
        .text()
        .then((body) => {
          capturedBodies.push(body)
        })
        .catch(() => undefined),
    )
  })

  // Logged-out detail page: CTA login link, SSR privacy.
  const visitorResponse = await page.goto(`/listings/${listing.id}`)
  expect(visitorResponse?.status()).toBe(200)
  const visitorHtml = await visitorResponse!.text()
  expectNoSecrets(visitorHtml, ownerSecrets, 'logged-out inquiry fixture SSR HTML')
  await expect(page.getByRole('link', { name: 'Sign in to inquire' })).toBeVisible()

  // Student signs in and opens the room.
  await signIn(page, student.email, TEST_PASSWORD)
  const studentResponse = await page.goto(`/listings/${listing.id}`)
  expect(studentResponse?.status()).toBe(200)
  const studentHtml = await studentResponse!.text()
  expectNoSecrets(studentHtml, ownerSecrets, 'logged-in student SSR HTML')
  const textarea = page.getByLabel('Message to owner')
  await expect(textarea).toBeVisible()

  // Duplicate open inquiry: seed an open row after the form loaded, then submit.
  const { data: seededInquiry, error: seedError } = await admin
    .from('inquiries')
    .insert({
      listing_id: listing.id,
      tenant_id: student.id,
      message: 'Seeded open inquiry that races the visible form.',
    })
    .select('id')
    .single<{ id: string }>()
  expect(seedError).toBeNull()
  const inquiryMessage =
    'Hi, is this room available from next month? I am a second-year CSE student.'
  await textarea.fill(inquiryMessage)
  await expect(page.getByText(`${inquiryMessage.length} / 1000`, { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Send inquiry' }).click()
  await expect(
    page.getByText('You already have an open inquiry for this room. The owner will be in touch.'),
  ).toBeVisible()
  await expect(page.getByText('Inquiry sent', { exact: true })).toHaveCount(0)
  await expect(textarea).toBeVisible()

  // Clear the seeded row, reload and send for real.
  const { error: seededDeleteError } = await admin
    .from('inquiries')
    .delete()
    .eq('id', seededInquiry!.id)
  expect(seededDeleteError).toBeNull()
  await page.reload()
  await expect(page.getByLabel('Message to owner')).toBeVisible()
  await page.getByLabel('Message to owner').fill(inquiryMessage)
  await page.getByRole('button', { name: 'Send inquiry' }).click()
  await expect(page.getByText('Inquiry sent', { exact: true })).toBeVisible()
  await expect(page.getByText('The owner will be in touch.', { exact: true })).toBeVisible()
  await expect(page.getByText(inquiryMessage, { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Send inquiry' })).toHaveCount(0)
  await expect(page.getByLabel('Message to owner')).toHaveCount(0)

  // Sent state persists across reload.
  await page.reload()
  await expect(page.getByText('Inquiry sent', { exact: true })).toBeVisible()
  await expect(page.getByText(inquiryMessage, { exact: true })).toBeVisible()
  await expect(page.getByLabel('Message to owner')).toHaveCount(0)

  const { data: inquiryRow, error: inquiryError } = await admin
    .from('inquiries')
    .select('id, status, message, tenant_id, listing_id')
    .eq('listing_id', listing.id)
    .eq('tenant_id', student.id)
    .single<{
      id: string
      status: string
      message: string
      tenant_id: string
      listing_id: string
    }>()
  expect(inquiryError).toBeNull()
  expect(inquiryRow).toMatchObject({
    status: 'new',
    message: inquiryMessage,
    tenant_id: student.id,
    listing_id: listing.id,
  })

  const { data: notificationRows, error: notificationError } = await admin
    .from('notifications')
    .select('title, body, link, is_read')
    .eq('user_id', owner.id)
    .eq('type', 'new_message')
    .order('created_at', { ascending: false })
    .limit(1)
    .returns<Array<{ title: string; body: string; link: string; is_read: boolean }>>()
  expect(notificationError).toBeNull()
  expect(notificationRows?.[0]).toMatchObject({
    title: 'New student inquiry',
    link: '/owner/inquiries',
    is_read: false,
  })
  expect(notificationRows?.[0]?.body).toContain(title)

  // Flush captured network payloads and verify no owner contact leaked.
  capturePrivate = false
  await page.waitForLoadState('networkidle')
  await Promise.allSettled([...pendingCaptures])
  expect(capturedBodies.length).toBeGreaterThan(0)
  for (const body of capturedBodies) {
    expectNoSecrets(body, ownerSecrets, 'captured logged-out/student network payload')
  }

  // Owner signs in, lands on the inquiry inbox (alias resolves to /owner/inquiries).
  await signOutViaMenu(page)
  await signIn(page, owner.email, TEST_PASSWORD)
  await expect(page).toHaveURL(/\/owner$/)
  await page.goto('/dashboard/inquiries')
  await expect(page).toHaveURL((url) => url.pathname === '/owner/inquiries')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Student inquiries')
  await expect(
    page
      .getByRole('navigation', { name: 'Owner dashboard navigation' })
      .getByRole('link', { name: 'Inquiries' }),
  ).toBeVisible()

  const card = page.locator('article').filter({ hasText: inquiryMessage })
  await expect(card).toBeVisible()
  await expect(card.getByRole('img', { name: `Photo of ${title}` })).toBeVisible()
  await expect(card.getByText('Ananya Krishnan', { exact: true })).toBeVisible()
  await expect(card.getByRole('link', { name: title })).toHaveAttribute(
    'href',
    `/owner/listings/${listing.id}`,
  )
  await expect(card.getByText('New', { exact: true }).first()).toBeVisible()
  await expect(card.getByRole('button', { name: 'Mark as contacted' })).toBeVisible()
  await expect(card.locator('a[href^="tel:"], a[href^="mailto:"]')).toHaveCount(0)

  const ownerHtml = await page.content()
  expectNoSecrets(ownerHtml, studentSecrets, 'owner inquiries HTML')

  // Owner inbox stays within the viewport on a 360px phone.
  await page.setViewportSize({ width: 360, height: 900 })
  const mobileOverflow = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    body: document.body.scrollWidth - document.body.clientWidth,
  }))
  expect(mobileOverflow.document).toBeLessThanOrEqual(0)
  expect(mobileOverflow.body).toBeLessThanOrEqual(0)
  await page.setViewportSize({ width: 1280, height: 900 })

  // new -> contacted
  await Promise.all([
    page.waitForURL(
      (url) =>
        url.pathname === '/owner/inquiries' && url.searchParams.get('notice') === 'inquiry-updated',
    ),
    card.getByRole('button', { name: 'Mark as contacted' }).click(),
  ])
  await expect(page.getByText('Inquiry status updated.', { exact: true })).toBeVisible()
  await expect(card.getByText('Contacted', { exact: true }).first()).toBeVisible()
  await expect(card.getByRole('button', { name: 'Mark as closed' })).toBeVisible()
  await expect
    .poll(async () => {
      const { data } = await admin
        .from('inquiries')
        .select('status')
        .eq('id', inquiryRow!.id)
        .single<{ status: string }>()
      return data?.status
    })
    .toBe('contacted')

  // contacted -> closed
  await card.getByRole('button', { name: 'Mark as closed' }).click()
  await expect(card.getByText('No further action needed.')).toBeVisible()
  await expect(card.getByRole('button', { name: 'Mark as closed' })).toHaveCount(0)
  await expect
    .poll(async () => {
      const { data } = await admin
        .from('inquiries')
        .select('status')
        .eq('id', inquiryRow!.id)
        .single<{ status: string }>()
      return data?.status
    })
    .toBe('closed')

  expect(consoleErrors).toEqual([])
})
