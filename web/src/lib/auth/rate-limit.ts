import 'server-only'

import { headers } from 'next/headers'

import { checkRateLimit, type RateLimitName, type RateLimitResult } from '@/lib/rate-limit'

export async function getClientIp() {
  const headerStore = await headers()
  const forwarded = headerStore.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim()
    if (first) return first
  }
  return headerStore.get('x-real-ip')?.trim() || 'local'
}

export async function limitAuthRequest(
  name: RateLimitName,
  identifier?: string,
): Promise<RateLimitResult> {
  const ip = await getClientIp()
  return checkRateLimit(name, identifier ? `${ip}:${identifier}` : ip)
}

export function rateLimitMessage(result: RateLimitResult) {
  const minutes = Math.max(1, Math.ceil(result.retryAfterSeconds / 60))
  const unit = minutes === 1 ? 'minute' : 'minutes'
  return `Too many attempts. Try again in about ${minutes} ${unit}.`
}
