import type { Page } from '@playwright/test'

import { TEST_PASSWORD, createTestUser, deleteUser } from './helpers/users'
import { expect, signIn, test } from './fixtures'

const createdUserIds: string[] = []

test.afterEach(async () => {
  while (createdUserIds.length > 0) {
    const id = createdUserIds.pop()
    if (id) await deleteUser(id)
  }
})

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
] as const

interface OverflowReport {
  viewportWidth: number
  documentScrollWidth: number
  bodyScrollWidth: number
  offenders: string[]
}

async function measureHorizontalOverflow(page: Page): Promise<OverflowReport> {
  return page.evaluate(() => {
    const root = document.documentElement
    const viewportWidth = root.clientWidth
    const offenders: string[] = []

    const clipsHorizontally = (element: Element) => {
      // `body { overflow-x: clip }` is the global safety net, not real clipping:
      // ignore it so layout overflow beyond the viewport is still reported.
      let node: Element | null = element.parentElement
      while (node && node !== document.body) {
        const style = getComputedStyle(node)
        if (/(hidden|clip|auto|scroll)/.test(style.overflowX)) return true
        node = node.parentElement
      }
      return false
    }

    for (const element of Array.from(document.body.querySelectorAll('*'))) {
      if (!(element instanceof HTMLElement || element instanceof SVGElement)) continue
      const style = getComputedStyle(element)
      if (style.display === 'none' || style.visibility === 'hidden') continue
      if (style.position === 'fixed') continue
      if (style.clip === 'rect(0px, 0px, 0px, 0px)') continue
      const rect = element.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) continue
      if (rect.right > viewportWidth + 1 || rect.left < -1) {
        if (clipsHorizontally(element)) continue
        const label = `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ''}`
        const text = (element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 48)
        offenders.push(
          `${label} [${Math.round(rect.left)}..${Math.round(rect.right)}] ${text ? `"${text}"` : ''}`,
        )
        if (offenders.length >= 12) break
      }
    }

    return {
      viewportWidth,
      documentScrollWidth: root.scrollWidth,
      bodyScrollWidth: document.body.scrollWidth,
      offenders,
    }
  })
}

async function expectNoHorizontalOverflow(page: Page, label: string) {
  const report = await measureHorizontalOverflow(page)
  expect(
    report.documentScrollWidth,
    `${label}: document scrollWidth ${report.documentScrollWidth} exceeds viewport ${report.viewportWidth}`,
  ).toBeLessThanOrEqual(report.viewportWidth + 1)
  expect(
    report.bodyScrollWidth,
    `${label}: body scrollWidth ${report.bodyScrollWidth} exceeds viewport ${report.viewportWidth}`,
  ).toBeLessThanOrEqual(report.viewportWidth + 1)
  expect(report.offenders, `${label}: elements extend past the viewport`).toEqual([])
}

test('student home fits 360, 768 and 1440 px without horizontal scroll', async ({ page }) => {
  const email = `roomi.e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.student@gmail.com`
  const user = await createTestUser({ email, role: 'student', fullName: 'Ananya Krishnan' })
  createdUserIds.push(user.id)

  await signIn(page, email, TEST_PASSWORD)
  await expect(page).toHaveURL((url) => url.pathname === '/student')
  await expect(page.getByRole('heading', { level: 1 })).toContainText(
    'Find your next room, Ananya.',
  )

  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport)
    await page.goto('/student')
    await expect(
      page.getByRole('navigation', { name: 'Student dashboard navigation' }),
    ).toBeVisible()
    await expect(page.locator('[data-dashboard-role="student"]')).toBeVisible()
    await expectNoHorizontalOverflow(page, `student home @ ${viewport.width}px`)
  }
})

test('owner home fits 360, 768 and 1440 px without horizontal scroll', async ({ page }) => {
  const email = `roomi.e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.owner@gmail.com`
  const user = await createTestUser({ email, role: 'owner', fullName: 'Lakshmi Narayanan' })
  createdUserIds.push(user.id)

  await signIn(page, email, TEST_PASSWORD)
  await expect(page).toHaveURL((url) => url.pathname === '/owner')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Your rooms, at a glance.')

  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport)
    await page.goto('/owner')
    await expect(page.getByRole('navigation', { name: 'Owner dashboard navigation' })).toBeVisible()
    await expect(page.locator('[data-dashboard-role="owner"]')).toBeVisible()
    await expectNoHorizontalOverflow(page, `owner home @ ${viewport.width}px`)
  }
})

test('admin home fits 360, 768 and 1440 px without horizontal scroll', async ({ page }) => {
  const email = `roomi.e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.admin@gmail.com`
  const user = await createTestUser({ email, role: 'admin', fullName: 'Roomi Admin' })
  createdUserIds.push(user.id)

  await signIn(page, email, TEST_PASSWORD)
  await expect(page).toHaveURL((url) => url.pathname === '/admin')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Keep Roomi trustworthy.')

  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport)
    await page.goto('/admin')
    await expect(page.getByRole('navigation', { name: 'Admin dashboard navigation' })).toBeVisible()
    await expect(page.locator('[data-dashboard-role="admin"]')).toBeVisible()
    await expectNoHorizontalOverflow(page, `admin home @ ${viewport.width}px`)
  }
})

test('each role home uses a distinct shell, navigation landmark and heading', async ({
  browser,
}) => {
  const stamp = `${Date.now()}.${Math.random().toString(36).slice(2, 8)}`
  const accounts = await Promise.all([
    createTestUser({
      email: `roomi.e2e.${stamp}.student@gmail.com`,
      role: 'student',
      fullName: 'Ananya Krishnan',
    }),
    createTestUser({
      email: `roomi.e2e.${stamp}.owner@gmail.com`,
      role: 'owner',
      fullName: 'Lakshmi Narayanan',
    }),
    createTestUser({
      email: `roomi.e2e.${stamp}.admin@gmail.com`,
      role: 'admin',
      fullName: 'Roomi Admin',
    }),
  ])
  for (const account of accounts) createdUserIds.push(account.id)

  const expectations = [
    {
      email: accounts[0]!.email,
      path: '/student',
      role: 'student',
      navLabel: 'Student dashboard navigation',
      navItems: [
        'Home',
        'Saved',
        'Recently viewed',
        'Enquiries',
        'My reviews',
        'Alerts',
        'Safety',
        'Profile',
      ],
      heading: 'Find your next room, Ananya.',
    },
    {
      email: accounts[1]!.email,
      path: '/owner',
      role: 'owner',
      navLabel: 'Owner dashboard navigation',
      navItems: [
        'Overview',
        'My listings',
        'Enquiries',
        'Inquiries',
        'Reviews',
        'Analytics',
        'Promote',
        'Payments',
        'Profile',
      ],
      heading: 'Your rooms, at a glance.',
    },
    {
      email: accounts[2]!.email,
      path: '/admin',
      role: 'admin',
      navLabel: 'Admin dashboard navigation',
      navItems: ['Overview', 'Listings', 'Reports', 'Profile'],
      heading: 'Keep Roomi trustworthy.',
    },
  ] as const

  const navLabels = expectations.map((item) => item.navLabel)
  const headings = new Set<string>()

  for (const item of expectations) {
    const context = await browser.newContext()
    const page = await context.newPage()
    try {
      await signIn(page, item.email, TEST_PASSWORD)
      await expect(page).toHaveURL((url) => url.pathname === item.path)
      await expect(page.locator(`[data-dashboard-role="${item.role}"]`)).toBeVisible()
      await expect(page.getByRole('heading', { level: 1 })).toContainText(item.heading)
      headings.add(item.heading)

      const nav = page.getByRole('navigation', { name: item.navLabel })
      await expect(nav).toBeVisible()
      await expect(nav.getByRole('link')).toHaveText([...item.navItems])

      for (const otherLabel of navLabels.filter((label) => label !== item.navLabel)) {
        await expect(page.getByRole('navigation', { name: otherLabel })).toHaveCount(0)
      }
    } finally {
      await context.close()
    }
  }

  expect(headings.size).toBe(3)
})
