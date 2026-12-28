import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { RATE_LIMITS, checkRateLimit, resetMemoryRateLimits } from './rate-limit'

describe('checkRateLimit (in-memory fallback)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'))
    resetMemoryRateLimits()
  })

  afterEach(() => {
    resetMemoryRateLimits()
    vi.useRealTimers()
  })

  it('allows requests up to the limit, blocks the next one and resets after the window', async () => {
    const { limit, windowMs } = RATE_LIMITS.passwordReset

    for (let attempt = 1; attempt <= limit; attempt += 1) {
      const result = await checkRateLimit('passwordReset', '203.0.113.10')
      expect(result.success).toBe(true)
      expect(result.limit).toBe(limit)
      expect(result.remaining).toBe(limit - attempt)
    }

    const blocked = await checkRateLimit('passwordReset', '203.0.113.10')
    expect(blocked.success).toBe(false)
    expect(blocked.remaining).toBe(0)
    expect(blocked.retryAfterSeconds).toBe(Math.ceil(windowMs / 1000))

    vi.advanceTimersByTime(windowMs - 1000)
    expect((await checkRateLimit('passwordReset', '203.0.113.10')).success).toBe(false)

    vi.advanceTimersByTime(1000)
    const fresh = await checkRateLimit('passwordReset', '203.0.113.10')
    expect(fresh.success).toBe(true)
    expect(fresh.remaining).toBe(limit - 1)
  })

  it('keeps separate buckets per action and per client identifier', async () => {
    const loginLimit = RATE_LIMITS.login.limit
    for (let attempt = 0; attempt < loginLimit; attempt += 1) {
      await checkRateLimit('login', '198.51.100.4')
    }

    expect((await checkRateLimit('login', '198.51.100.4')).success).toBe(false)
    expect((await checkRateLimit('login', '198.51.100.5')).success).toBe(true)
    expect((await checkRateLimit('signup', '198.51.100.4')).success).toBe(true)
  })

  it('normalizes unusual identifiers instead of failing', async () => {
    const result = await checkRateLimit('login', 'weird id\twith spaces/and:chars')
    expect(result.success).toBe(true)
    expect(result.remaining).toBe(RATE_LIMITS.login.limit - 1)
  })

  it('ships the documented limits', () => {
    expect(RATE_LIMITS.login.limit).toBe(20)
    expect(RATE_LIMITS.signup.limit).toBe(10)
    expect(RATE_LIMITS.passwordReset.limit).toBe(5)
    expect(RATE_LIMITS.verifyResetCode.limit).toBe(10)
    expect(RATE_LIMITS.resendEmail.limit).toBe(5)
    expect(RATE_LIMITS.changePassword.limit).toBe(10)
    expect(RATE_LIMITS.deleteAccount.limit).toBe(5)
    expect(RATE_LIMITS.oauth.limit).toBe(20)
  })
})
