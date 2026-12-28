import 'server-only'

import { serverEnv } from '@/lib/env/server'

export interface RateLimitResult {
  success: boolean
  limit: number
  remaining: number
  retryAfterSeconds: number
}

interface MemoryEntry {
  count: number
  resetAt: number
}

const memoryStore = new Map<string, MemoryEntry>()
const MEMORY_MAX_KEYS = 5000

export const RATE_LIMITS = {
  login: { limit: 20, windowMs: 10 * 60 * 1000 },
  signup: { limit: 10, windowMs: 30 * 60 * 1000 },
  passwordReset: { limit: 5, windowMs: 15 * 60 * 1000 },
  verifyResetCode: { limit: 10, windowMs: 15 * 60 * 1000 },
  resendEmail: { limit: 5, windowMs: 15 * 60 * 1000 },
  changePassword: { limit: 10, windowMs: 15 * 60 * 1000 },
  deleteAccount: { limit: 5, windowMs: 60 * 60 * 1000 },
  oauth: { limit: 20, windowMs: 10 * 60 * 1000 },
} as const

export type RateLimitName = keyof typeof RATE_LIMITS

function pruneMemory(now: number) {
  for (const [key, entry] of memoryStore) {
    if (entry.resetAt <= now) memoryStore.delete(key)
  }
  while (memoryStore.size >= MEMORY_MAX_KEYS) {
    const oldest = memoryStore.keys().next().value
    if (oldest === undefined) break
    memoryStore.delete(oldest)
  }
}

function checkMemory(key: string, limit: number, windowMs: number): RateLimitResult {
  const now = Date.now()
  const existing = memoryStore.get(key)

  if (!existing || existing.resetAt <= now) {
    if (memoryStore.size >= MEMORY_MAX_KEYS) pruneMemory(now)
    const resetAt = now + windowMs
    memoryStore.set(key, { count: 1, resetAt })
    return { success: true, limit, remaining: Math.max(0, limit - 1), retryAfterSeconds: 0 }
  }

  existing.count += 1
  const remaining = Math.max(0, limit - existing.count)
  return {
    success: existing.count <= limit,
    limit,
    remaining,
    retryAfterSeconds: existing.count > limit ? Math.max(1, Math.ceil((existing.resetAt - now) / 1000)) : 0,
  }
}

const UPSTASH_LUA = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
end
local ttl = redis.call('PTTL', KEYS[1])
return {count, ttl}
`

async function checkUpstash(
  key: string,
  limit: number,
  windowMs: number,
): Promise<RateLimitResult | null> {
  const url = serverEnv.upstashRedisRestUrl
  const token = serverEnv.upstashRedisRestToken
  if (!url || !token) return null

  try {
    const response = await fetch(`${url.replace(/\/$/, '')}/pipeline`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([['EVAL', UPSTASH_LUA, '1', key, String(windowMs)]]),
      cache: 'no-store',
      signal: AbortSignal.timeout(2500),
    })
    if (!response.ok) return null
    const payload = (await response.json()) as Array<{ result?: [number, number] }>
    const result = payload[0]?.result
    if (!Array.isArray(result)) return null

    const count = Number(result[0])
    const ttlMs = Number(result[1])
    if (!Number.isFinite(count)) return null

    return {
      success: count <= limit,
      limit,
      remaining: Math.max(0, limit - count),
      retryAfterSeconds: count > limit ? Math.max(1, Math.ceil(Math.max(ttlMs, 0) / 1000)) : 0,
    }
  } catch (error) {
    console.error('[rate-limit] Upstash request failed, using in-memory fallback:', error)
    return null
  }
}

/**
 * Fixed-window rate limiter. Uses Upstash Redis when configured (shared across
 * serverless instances) and falls back to a bounded in-memory window locally.
 */
export async function checkRateLimit(
  name: RateLimitName,
  identifier: string,
): Promise<RateLimitResult> {
  const { limit, windowMs } = RATE_LIMITS[name]
  const safeIdentifier = identifier.replace(/[^a-zA-Z0-9:._@-]/g, '_').slice(0, 160) || 'unknown'
  const key = `roomi:ratelimit:${name}:${safeIdentifier}`

  const remote = await checkUpstash(key, limit, windowMs)
  if (remote) return remote

  return checkMemory(key, limit, windowMs)
}

export function resetMemoryRateLimits() {
  memoryStore.clear()
}
