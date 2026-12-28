import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight, Compass, MapPin, ShieldCheck } from 'lucide-react'

import { ListingsBrowser } from '@/components/listings/listings-browser'
import { siteConfig } from '@/config/site'
import { getViewer } from '@/lib/auth/session'
import { hasSupabaseEnv } from '@/lib/env'
import { getListingPage } from '@/lib/listings-cache'
import type { BrowseResult } from '@/lib/listings-filters'
import { parseListingFiltersLenient } from '@/lib/listings-query'
import { loadSavedListingIds } from '@/lib/listings-saved'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = {
  title: 'Browse rooms',
  description: `Search approved PGs, rooms and flats around ${siteConfig.primaryCollege.name}. Filter by rent, distance, amenities and property type.`,
}

const EMPTY_RESULT: BrowseResult = { items: [], nextCursor: null }

export default async function ListingsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const filters = parseListingFiltersLenient(params)

  const [viewer, pageResult] = await Promise.all([
    getViewer().catch(() => null),
    getListingPage(filters).then(
      (result) => ({ ok: true as const, result }),
      () => ({ ok: false as const, result: EMPTY_RESULT }),
    ),
  ])

  let savedIds: string[] = []
  if (viewer?.role === 'student' && hasSupabaseEnv && pageResult.result.items.length > 0) {
    try {
      const supabase = await createClient()
      savedIds = await loadSavedListingIds(
        supabase,
        viewer.id,
        pageResult.result.items.map((item) => item.id),
      )
    } catch {
      savedIds = []
    }
  }

  return (
    <div className="relative overflow-hidden pb-20 pt-28 sm:pt-36">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[28rem] bg-[radial-gradient(ellipse_at_20%_0%,rgba(232,117,87,0.16),transparent_58%)]"
      />

      <div className="relative mx-auto w-full max-w-[1280px] px-5 sm:px-8">
        <header className="max-w-3xl">
          <p className="inline-flex items-center gap-3 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
            <Compass className="size-3.5" aria-hidden />
            Browse rooms
            <span aria-hidden className="h-px w-8 bg-foreground/25" />
          </p>
          <h1 className="mt-5 text-balance font-display text-[clamp(2.6rem,6.5vw,4.5rem)] font-medium leading-[0.95] tracking-[-0.045em]">
            Find your next <em className="italic text-accent">room.</em>
          </h1>
          <p className="mt-5 max-w-xl text-sm leading-7 text-muted sm:text-[15px]">
            Live, approved rooms around {siteConfig.primaryCollege.shortName}. Search by title, area
            or address — then narrow by rent, distance, amenities and more.
          </p>

          <ul className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted sm:text-sm">
            <li className="inline-flex items-center gap-1.5">
              <MapPin className="size-4 text-accent" aria-hidden />
              Around {siteConfig.primaryCollege.shortName}
            </li>
            <li className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-accent" aria-hidden />
              Reviewed before going live
            </li>
          </ul>
        </header>

        <div className="mt-10">
          <ListingsBrowser
            initialFilters={filters}
            initialItems={pageResult.result.items}
            initialNextCursor={pageResult.result.nextCursor}
            initialSavedIds={savedIds}
            initialError={
              pageResult.ok ? null : 'Rooms could not be loaded right now. Please try again.'
            }
            viewerRole={viewer?.role ?? null}
          />
        </div>

        <aside className="mt-16 flex flex-col justify-between gap-6 rounded-[2rem] border border-foreground/10 bg-surface/80 p-6 shadow-[0_30px_80px_-48px_rgba(0,0,0,0.9)] backdrop-blur sm:flex-row sm:items-center sm:p-8">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
              For owners
            </p>
            <h2 className="mt-2 font-display text-2xl font-medium leading-tight tracking-[-0.025em] sm:text-3xl">
              Own a room near campus?
            </h2>
            <p className="mt-2 max-w-lg text-sm leading-7 text-muted">
              Tell us about it. Once Roomi reviews and approves your listing, it appears here for
              students around {siteConfig.primaryCollege.shortName}.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Link
              href="/signup?role=owner"
              className="group inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition hover:bg-dawn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              List your PG
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-1"
                aria-hidden
              />
            </Link>
            <a
              href={`mailto:${siteConfig.supportEmail}?subject=${encodeURIComponent('Listing a room near SRM Ramapuram')}`}
              className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full border border-foreground/25 px-6 py-3 text-sm font-semibold text-foreground transition hover:border-accent hover:text-accent-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Talk to the team
            </a>
          </div>
        </aside>
      </div>
    </div>
  )
}
