'use client'

import { useEffect } from 'react'
import Link from 'next/link'

export default function ErrorPage({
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
    <main className="grid min-h-dvh place-items-center px-5 py-16">
      <div className="mx-auto max-w-md text-center">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-danger">
          Something broke
        </p>
        <h1 className="mt-4 text-balance font-display text-4xl font-medium tracking-[-0.03em]">
          We could not load this page.
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          The error has been noted. Try again, or head back home if it keeps happening.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-11 items-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition hover:bg-dawn"
          >
            Try again
          </button>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center rounded-full border border-foreground/25 px-6 py-3 text-sm font-semibold transition hover:border-accent hover:text-accent-strong"
          >
            Go home
          </Link>
        </div>
      </div>
    </main>
  )
}
