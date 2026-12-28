'use client'

import { useEffect, useRef, useState } from 'react'

import { CAPTCHA_FIELD_NAME } from '@/lib/auth/constants'
import { hasTurnstileEnv, publicEnv } from '@/lib/env'

const TURNSTILE_SCRIPT_URL =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

interface TurnstileWidgetOptions {
  sitekey: string
  theme?: 'light' | 'dark' | 'auto'
  size?: 'normal' | 'compact' | 'flexible'
  retry?: 'auto' | 'never'
  'refresh-expired'?: 'auto' | 'manual' | 'never'
  callback?: (token: string) => void
  'expired-callback'?: (token: string) => void
  'error-callback'?: (errorCode: string) => void
  'timeout-callback'?: () => void
}

interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileWidgetOptions) => string
  reset: (widgetId: string) => void
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

let turnstileScriptPromise: Promise<void> | null = null

function loadTurnstileScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (window.turnstile) return Promise.resolve()
  if (turnstileScriptPromise) return turnstileScriptPromise

  turnstileScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-roomi-turnstile]')
    if (existing) {
      if (existing.dataset.loaded === 'true') {
        resolve()
        return
      }
      existing.addEventListener('load', () => resolve(), { once: true })
      existing.addEventListener('error', () => reject(new Error('Turnstile failed to load')), {
        once: true,
      })
      return
    }

    const script = document.createElement('script')
    script.src = TURNSTILE_SCRIPT_URL
    script.async = true
    script.defer = true
    script.dataset.roomiTurnstile = 'true'
    script.addEventListener(
      'load',
      () => {
        script.dataset.loaded = 'true'
        resolve()
      },
      { once: true },
    )
    script.addEventListener(
      'error',
      () => {
        turnstileScriptPromise = null
        script.remove()
        reject(new Error('Turnstile failed to load'))
      },
      { once: true },
    )
    document.head.appendChild(script)
  })

  return turnstileScriptPromise
}

/**
 * Cloudflare Turnstile widget for email-sending auth forms. Renders nothing
 * until both Turnstile keys are configured. The token rides along in a hidden
 * `cf-turnstile-response` field and is verified server-side; after each server
 * response the one-time token is reset for the next attempt.
 */
export function TurnstileField({
  resetOn,
  className,
}: {
  resetOn?: unknown
  className?: string
}) {
  const siteKey = publicEnv.turnstileSiteKey
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)
  const lastReset = useRef(resetOn)
  const [token, setToken] = useState('')
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    if (!siteKey) return
    let cancelled = false

    loadTurnstileScript()
      .then(() => {
        if (cancelled || !containerRef.current || !window.turnstile) return
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          theme: 'dark',
          size: 'flexible',
          retry: 'auto',
          'refresh-expired': 'auto',
          callback: (value) => setToken(value),
          'expired-callback': () => setToken(''),
          'error-callback': () => setToken(''),
        })
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true)
      })

    return () => {
      cancelled = true
      const widgetId = widgetIdRef.current
      widgetIdRef.current = null
      if (widgetId !== null && window.turnstile) {
        try {
          window.turnstile.remove(widgetId)
        } catch {
          // Widget may already be gone during navigation.
        }
      }
    }
  }, [siteKey])

  useEffect(() => {
    if (lastReset.current === resetOn) return
    lastReset.current = resetOn
    setToken('')
    const widgetId = widgetIdRef.current
    if (widgetId !== null && window.turnstile) {
      try {
        window.turnstile.reset(widgetId)
      } catch {
        // A fresh widget will supply the next token on reload.
      }
    }
  }, [resetOn])

  if (!hasTurnstileEnv) return null

  return (
    <div className={className}>
      <div ref={containerRef} />
      <input type="hidden" name={CAPTCHA_FIELD_NAME} value={token} />
      {loadFailed ? (
        <p role="alert" className="mt-2 text-xs leading-5 text-danger">
          Verification could not load. Check your connection and refresh the page.
        </p>
      ) : null}
    </div>
  )
}
