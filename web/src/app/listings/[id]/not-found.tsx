import Link from 'next/link'

import { buttonClass } from '@/components/dashboard/ui'

/** Friendly 404 for invalid, deleted, pending or hidden listing ids. */
export default function ListingNotFound() {
  return (
    <div className="grid min-h-[60vh] place-items-center px-4 py-20">
      <div className="mx-auto max-w-md text-center">
        <p className="font-display text-sm font-medium italic tracking-[0.04em] text-accent">
          404 · Room not found
        </p>
        <h1 className="mt-4 text-balance font-display text-4xl font-medium tracking-[-0.03em]">
          This room is no longer available.
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          The listing may have been removed, rented out, or the link might be wrong. Browse other
          approved rooms near SRM Ramapuram instead.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href="/listings" className={buttonClass('primary')}>
            Browse rooms
          </Link>
          <Link href="/" className={buttonClass('secondary')}>
            Back to Roomi
          </Link>
        </div>
      </div>
    </div>
  )
}
