'use client'

import { useEffect } from 'react'
import Link from 'next/link'

import { buttonClass } from '@/components/dashboard/ui'

/**
 * Error boundary for a single listing detail page. Keeps the site header and
 * footer from the root layout and offers both a retry and a way back to browse.
 */
export default function ListingDetailError({
  error,
  retry,
  reset,
}: {
  error: Error & { digest?: string }
  retry?: () => void
  reset?: () => void
}) {
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
      void import('@sentry/nextjs').then((Sentry) => {
        Sentry.captureException(error)
      })
    }
  }, [error])

  function recover() {
    if (retry) {
      retry()
      return
    }
    if (reset) {
      reset()
      return
    }
    window.location.reload()
  }

  return (
    <div className="grid min-h-[60vh] place-items-center px-4 py-20">
      <div className="mx-auto max-w-md text-center">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-danger">
          Room details unavailable
        </p>
        <h1 className="mt-4 text-balance font-display text-4xl font-medium tracking-[-0.03em]">
          We could not load this room.
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          Something went wrong while loading this listing. Try again, or browse other approved rooms
          near campus.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={recover} className={buttonClass('primary')}>
            Try again
          </button>
          <Link href="/listings" className={buttonClass('secondary')}>
            Browse rooms
          </Link>
        </div>
      </div>
    </div>
  )
}
