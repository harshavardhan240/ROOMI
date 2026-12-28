import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'

import { buttonClass } from '@/components/dashboard/ui'

export function Pagination({
  page,
  totalPages,
  makeHref,
  ariaLabel = 'Pagination',
}: {
  page: number
  totalPages: number
  makeHref: (page: number) => string
  ariaLabel?: string
}) {
  if (totalPages <= 1) return null
  const previous = Math.max(1, page - 1)
  const next = Math.min(totalPages, page + 1)

  return (
    <nav aria-label={ariaLabel} className="mt-7 flex flex-wrap items-center justify-between gap-3">
      {page > 1 ? (
        <Link href={makeHref(previous)} rel="prev" className={buttonClass('secondary')}>
          <ChevronLeft className="size-4" aria-hidden />
          Previous
        </Link>
      ) : (
        <span className={buttonClass('secondary', 'pointer-events-none opacity-40')} aria-disabled>
          <ChevronLeft className="size-4" aria-hidden />
          Previous
        </span>
      )}
      <p className="text-xs text-muted" aria-live="polite">
        Page {page} of {totalPages}
      </p>
      {page < totalPages ? (
        <Link href={makeHref(next)} rel="next" className={buttonClass('secondary')}>
          Next
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      ) : (
        <span className={buttonClass('secondary', 'pointer-events-none opacity-40')} aria-disabled>
          Next
          <ChevronRight className="size-4" aria-hidden />
        </span>
      )}
    </nav>
  )
}
