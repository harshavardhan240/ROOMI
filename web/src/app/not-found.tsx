import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'This room listing is not available on Roomi or may have been removed.',
  robots: { index: false, follow: false },
}

export default function NotFound() {
  return (
    <div className="grid min-h-[60vh] place-items-center px-5 py-16">
      <div className="mx-auto max-w-md text-center">
        <p className="font-display text-sm font-medium italic tracking-[0.04em] text-accent">404</p>
        <h1 className="mt-4 text-balance font-display text-4xl font-medium tracking-[-0.03em]">
          This room does not exist.
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          The page you are looking for may have moved, or the listing may no longer be available.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex min-h-11 items-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition hover:bg-dawn"
        >
          Back to Roomi
        </Link>
      </div>
    </div>
  )
}
