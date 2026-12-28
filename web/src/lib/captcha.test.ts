import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { verifyCaptcha, verifyTurnstileToken } from './captcha'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('verifyTurnstileToken', () => {
  it('posts the token and secret to Cloudflare siteverify', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ success: true }), { status: 200 }))

    const result = await verifyTurnstileToken({
      secret: 'secret-key',
      token: 'token-value',
      remoteIp: '203.0.113.5',
      fetcher: fetcher as unknown as typeof fetch,
    })

    expect(result).toBe(true)
    expect(fetcher).toHaveBeenCalledTimes(1)
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://challenges.cloudflare.com/turnstile/v0/siteverify')
    expect(init.method).toBe('POST')
    const body = init.body as URLSearchParams
    expect(body.get('secret')).toBe('secret-key')
    expect(body.get('response')).toBe('token-value')
    expect(body.get('remoteip')).toBe('203.0.113.5')
  })

  it('rejects missing tokens, missing secrets and oversized tokens without calling Cloudflare', async () => {
    const fetcher = vi.fn()

    expect(
      await verifyTurnstileToken({
        secret: 'secret-key',
        token: '   ',
        fetcher: fetcher as unknown as typeof fetch,
      }),
    ).toBe(false)
    expect(
      await verifyTurnstileToken({
        secret: '',
        token: 'token-value',
        fetcher: fetcher as unknown as typeof fetch,
      }),
    ).toBe(false)
    expect(
      await verifyTurnstileToken({
        secret: 'secret-key',
        token: 'x'.repeat(2049),
        fetcher: fetcher as unknown as typeof fetch,
      }),
    ).toBe(false)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('returns false when Cloudflare rejects the token or the request fails', async () => {
    const rejected = vi.fn(async () =>
      new Response(JSON.stringify({ success: false, 'error-codes': ['invalid-input-response'] }), {
        status: 200,
      }),
    )
    expect(
      await verifyTurnstileToken({
        secret: 'secret-key',
        token: 'bad-token',
        fetcher: rejected as unknown as typeof fetch,
      }),
    ).toBe(false)

    const httpError = vi.fn(async () => new Response('nope', { status: 500 }))
    expect(
      await verifyTurnstileToken({
        secret: 'secret-key',
        token: 'token-value',
        fetcher: httpError as unknown as typeof fetch,
      }),
    ).toBe(false)

    const networkError = vi.fn(async () => {
      throw new Error('offline')
    })
    expect(
      await verifyTurnstileToken({
        secret: 'secret-key',
        token: 'token-value',
        fetcher: networkError as unknown as typeof fetch,
      }),
    ).toBe(false)
  })
})

describe('verifyCaptcha', () => {
  it('skips the check when no Turnstile secret is configured (local setup)', async () => {
    const result = await verifyCaptcha(new FormData())
    expect(result).toEqual({ ok: true })
  })
})
