import 'server-only'

import { headers } from 'next/headers'

import { CAPTCHA_FIELD_NAME } from '@/lib/auth/constants'
import { serverEnv } from '@/lib/env/server'

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

export type CaptchaResult = { ok: true } | { ok: false; message: string }

interface SiteverifyResponse {
  success?: boolean
}

/**
 * Verifies a Turnstile token against Cloudflare. Kept separate from the
 * request-bound wrapper so unit tests can pass a fake fetcher.
 */
export async function verifyTurnstileToken({
  secret,
  token,
  remoteIp,
  fetcher = fetch,
}: {
  secret: string
  token: string
  remoteIp?: string
  fetcher?: typeof fetch
}): Promise<boolean> {
  const trimmedSecret = secret.trim()
  const trimmedToken = token.trim()
  if (!trimmedSecret || !trimmedToken || trimmedToken.length > 2048) return false

  const body = new URLSearchParams({ secret: trimmedSecret, response: trimmedToken })
  if (remoteIp) body.set('remoteip', remoteIp)

  try {
    const response = await fetcher(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) return false
    const data = (await response.json()) as SiteverifyResponse
    return data.success === true
  } catch {
    return false
  }
}

/**
 * Checks the Turnstile token on email-sending server actions. When no secret
 * is configured (local setup, tests) the check is skipped so auth keeps
 * working without third-party keys; staging and production set both keys.
 */
export async function verifyCaptcha(formData: FormData): Promise<CaptchaResult> {
  const secret = serverEnv.turnstileSecretKey
  if (!secret) return { ok: true }

  const token = String(formData.get(CAPTCHA_FIELD_NAME) ?? '')
  if (!token.trim()) {
    return {
      ok: false,
      message: 'Please complete the verification challenge before continuing.',
    }
  }

  const headerStore = await headers()
  const forwarded = headerStore.get('x-forwarded-for')
  const remoteIp =
    forwarded?.split(',')[0]?.trim() || headerStore.get('x-real-ip')?.trim() || undefined

  const verified = await verifyTurnstileToken({ secret, token, remoteIp })
  if (!verified) {
    console.warn('[captcha] Turnstile verification failed')
    return {
      ok: false,
      message: 'Verification failed. Refresh the page and try again.',
    }
  }
  return { ok: true }
}
