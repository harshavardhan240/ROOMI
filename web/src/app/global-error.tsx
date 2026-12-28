'use client'

import { useEffect } from 'react'

// This page replaces the root layout when it crashes, so it uses inline styles
// instead of Tailwind classes that may not have loaded.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
      void import('@sentry/nextjs').then((Sentry) => {
        Sentry.captureException(error)
      })
    }
  }, [error])

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          padding: '24px',
          background: '#17100d',
          color: '#f7ede2',
          fontFamily: 'ui-sans-serif, system-ui, -apple-system, sans-serif',
        }}
      >
        <main style={{ maxWidth: '480px', textAlign: 'center' }}>
          <p
            style={{
              margin: 0,
              fontSize: '12px',
              fontWeight: 600,
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              color: '#e87557',
            }}
          >
            Roomi
          </p>
          <h1 style={{ margin: '16px 0 0', fontSize: '36px', lineHeight: 1.1 }}>
            Something went wrong.
          </h1>
          <p style={{ margin: '12px 0 0', fontSize: '15px', lineHeight: 1.6, color: '#c2ab9c' }}>
            The app could not start this page. Please try again.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: '28px',
              minHeight: '44px',
              border: 0,
              borderRadius: '999px',
              padding: '12px 24px',
              background: '#e87557',
              color: '#1d0d07',
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  )
}
