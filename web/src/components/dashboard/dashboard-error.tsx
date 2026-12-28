'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { AlertTriangle, RotateCcw } from 'lucide-react'

export function DashboardError({
  error,
  reset,
  homeHref = '/',
}: {
  error: Error & { digest?: string }
  reset: () => void
  homeHref?: string
}) {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
      void import('@sentry/nextjs').then((Sentry) => {
        Sentry.captureException(error)
      })
    }
  }, [error])

  return (
    <div className="mx-auto w-full max-w-[1160px] px-4 py-10 sm:px-8">
      <section className="rounded-[2rem] border border-danger/30 bg-surface/85 p-6 shadow-[0_40px_100px_-48px_rgba(0,0,0,0.9)] sm:p-10">
        <span className="grid size-12 place-items-center rounded-full border border-danger/35 bg-danger/10 text-danger">
          <AlertTriangle className="size-5" aria-hidden />
        </span>
        <p className="mt-5 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-danger">
          Something broke
        </p>
        <h1 className="mt-3 text-balance font-display text-[clamp(2rem,4vw,3rem)] font-medium leading-[1.02] tracking-[-0.035em]">
          We could not load this part of your workspace.
        </h1>
        <p className="mt-3 max-w-lg text-sm leading-7 text-muted">
          The error has been noted. Try again, or head back to your workspace home if it keeps
          happening.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-colors hover:bg-dawn"
          >
            <RotateCcw className="size-4" aria-hidden />
            Try again
          </button>
          <Link
            href={homeHref}
            className="inline-flex min-h-12 items-center rounded-full border border-foreground/25 px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
          >
            Back to workspace home
          </Link>
        </div>
      </section>
    </div>
  )
}
