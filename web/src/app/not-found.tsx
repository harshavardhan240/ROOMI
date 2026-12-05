import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-16">
      <div className="mx-auto max-w-md text-center">
        <p className="font-display text-sm font-semibold uppercase tracking-[0.2em] text-accent">
          404
        </p>
        <h1 className="mt-4 text-balance font-display text-4xl font-semibold tracking-tight">
          This room does not exist.
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted">
          The page you are looking for may have moved, or the listing may no longer be available.
        </p>
        <Link
          href="/"
          className="mt-8 inline-flex min-h-11 items-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground"
        >
          Back to Roomi
        </Link>
      </div>
    </main>
  )
}
