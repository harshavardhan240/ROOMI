import Link from 'next/link'
import { ArrowRight, Compass, ShieldAlert } from 'lucide-react'

import { roleHomePath } from '@/lib/auth/redirect'
import { getViewer } from '@/lib/auth/session'

/**
 * Shown when a signed-in user opens a page that belongs to another role.
 * middleware and role guards return HTTP 403 with this page.
 */
export default async function ForbiddenPage() {
  const viewer = await getViewer()
  const home = viewer ? roleHomePath(viewer.role) : '/'
  const homeLabel = viewer
    ? viewer.role === 'owner'
      ? 'Back to owner overview'
      : viewer.role === 'admin'
        ? 'Back to admin console'
        : 'Back to student home'
    : 'Back to home'

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-[760px] items-center px-5 py-20 sm:px-8">
      <section
        aria-labelledby="forbidden-heading"
        className="w-full rounded-[2rem] border border-danger/25 bg-surface/85 p-6 shadow-[0_40px_100px_-48px_rgba(0,0,0,0.9)] sm:p-10"
      >
        <div className="flex flex-wrap items-center gap-3">
          <span className="grid size-12 place-items-center rounded-full border border-danger/35 bg-danger/10 text-danger">
            <ShieldAlert className="size-5" aria-hidden />
          </span>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-danger">
            403 · Not for this account
          </p>
        </div>

        <h1
          id="forbidden-heading"
          className="mt-5 text-balance font-display text-[clamp(2.1rem,5vw,3.4rem)] font-medium leading-[1.02] tracking-[-0.035em]"
        >
          You don&apos;t have access to this part of Roomi.
        </h1>
        <p className="mt-4 max-w-xl text-sm leading-7 text-muted sm:text-[15px]">
          {viewer
            ? 'This page belongs to a different Roomi role. Use the workspace that matches your account, or head back to your own home screen.'
            : 'Sign in with the right Roomi account to open this page.'}
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href={home}
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-colors hover:bg-dawn"
          >
            {homeLabel}
            <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link
            href="/listings"
            className="inline-flex min-h-12 items-center gap-2 rounded-full border border-foreground/25 px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
          >
            <Compass className="size-4" aria-hidden />
            Browse rooms
          </Link>
        </div>
      </section>
    </div>
  )
}
