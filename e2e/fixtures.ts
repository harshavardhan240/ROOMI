import { test as base, expect, type Page } from '@playwright/test'

/**
 * Each test gets its own synthetic client IP so the app's per-IP login rate
 * limit (20 per 10 minutes, in-memory locally) never leaks between tests or
 * between repeated runs against the same dev server. The app reads the first
 * `x-forwarded-for` entry as the client IP.
 */
export const test = base.extend({
  extraHTTPHeaders: async ({}, use) => {
    const ip = `198.51.${Math.floor(Math.random() * 200) + 1}.${Math.floor(Math.random() * 250) + 1}`
    await use({ 'x-forwarded-for': ip })
  },
})

export { expect }

export async function fillLogin(page: Page, email: string, password: string) {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
}

export async function submitLogin(page: Page) {
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
}

export async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login')
  await fillLogin(page, email, password)
  await Promise.all([page.waitForURL((url) => url.pathname !== '/login'), submitLogin(page)])
}

export async function signOutViaMenu(page: Page) {
  await page.getByRole('button', { name: /^Account menu for/ }).click()
  await page.getByRole('menuitem', { name: 'Sign out' }).click()
  await page.waitForURL((url) => url.pathname === '/')
  await expect(page.locator('header').getByRole('link', { name: /Sign in/ })).toBeVisible()
}
