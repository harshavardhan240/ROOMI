import type { Metadata } from 'next'
import Link from 'next/link'
import {
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  MessagesSquare,
  Route,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'

import { BubbleHighlights } from '@/components/home/bubble-highlights'
import { Hero } from '@/components/home/hero'
import { ScrollStory } from '@/components/home/scroll-story'
import { ListingCard } from '@/components/listings/listing-card'
import { MagneticLink } from '@/components/ui/magnetic-link'
import { siteConfig } from '@/config/site'
import { getViewer } from '@/lib/auth/session'
import { hasSupabaseEnv } from '@/lib/env'
import { getListingPage } from '@/lib/listings-cache'
import { filterStateFromDefaults, type BrowseListing } from '@/lib/listings-filters'
import { loadSavedListingIds } from '@/lib/listings-saved'
import { firstParam } from '@/lib/search-params'
import { createClient } from '@/lib/supabase/server'

export const metadata: Metadata = {
  title: `${siteConfig.name} — Student housing around ${siteConfig.primaryCollege.shortName}`,
  description: siteConfig.description,
}

const PROMISES = [
  {
    icon: ShieldCheck,
    title: 'Verified before visible',
    body: 'Every room is checked before it goes live. No ghost listings, no bait prices, no surprises at the gate.',
  },
  {
    icon: Route,
    title: 'Distance, not guesswork',
    body: 'See the real walk or ride from SRM Ramapuram, so “near campus” finally means something.',
  },
  {
    icon: MessagesSquare,
    title: 'Straight to the owner',
    body: 'Contact details stay hidden until you sign in, then you talk directly. No brokers in the middle.',
  },
] as const

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const accountDeleted = firstParam(params.account) === 'deleted'

  const [viewer, featuredResult] = await Promise.all([
    getViewer().catch(() => null),
    getListingPage(filterStateFromDefaults({ sort: 'featured', limit: 3 })).then(
      (result) => ({ ok: true as const, items: result.items }),
      () => ({ ok: false as const, items: [] as BrowseListing[] }),
    ),
  ])
  const featured = featuredResult.items

  let savedIds: string[] = []
  if (viewer?.role === 'student' && hasSupabaseEnv && featured.length > 0) {
    try {
      const supabase = await createClient()
      savedIds = await loadSavedListingIds(
        supabase,
        viewer.id,
        featured.map((listing) => listing.id),
      )
    } catch {
      savedIds = []
    }
  }

  return (
    <>
      {accountDeleted ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-40 flex justify-center px-5">
          <p
            role="status"
            className="pointer-events-auto inline-flex max-w-md items-start gap-2.5 rounded-2xl border border-success/30 bg-[#17100d]/95 px-4 py-3 text-sm text-success shadow-[0_24px_60px_-24px_rgba(0,0,0,0.9)] backdrop-blur"
          >
            <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
            Your Roomi account and its data have been deleted.
          </p>
        </div>
      ) : null}

      <Hero />
      <ScrollStory featured={featured} />

      <section
        aria-labelledby="featured-heading"
        className="relative border-t border-foreground/10 py-20 sm:py-24"
      >
        <div className="relative mx-auto w-full max-w-[1160px] px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className="inline-flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
                <Sparkles className="size-3.5" aria-hidden />
                Rooms with a little more soul
              </p>
              <h2
                id="featured-heading"
                className="mt-3 max-w-xl text-balance font-display text-[clamp(1.9rem,3.4vw,2.75rem)] font-medium leading-[1.05] tracking-[-0.03em]"
              >
                Rooms that are <em className="italic text-accent">ready for you.</em>
              </h2>
              <p className="mt-4 max-w-lg text-sm leading-7 text-muted">
                Live, approved rooms around campus right now. Every card shows the real rent, the
                real distance from campus and the owner behind the door.
              </p>
            </div>

            <Link
              href="/listings"
              className="group inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/25 px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
            >
              Browse all rooms
              <ArrowRight
                className="size-4 transition-transform group-hover:translate-x-1"
                aria-hidden
              />
            </Link>
          </div>

          {featuredResult.ok && featured.length > 0 ? (
            <ul className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {featured.map((listing) => (
                <li key={listing.id} className="min-w-0">
                  <ListingCard
                    listing={listing}
                    saved={savedIds.includes(listing.id)}
                    viewerRole={viewer?.role ?? null}
                    returnTo="/listings"
                  />
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-10 rounded-[1.6rem] border border-dashed border-foreground/20 bg-surface/60 p-8 text-center sm:p-10">
              <p className="font-display text-2xl font-medium tracking-[-0.02em]">
                {featuredResult.ok ? 'No live rooms yet' : 'Rooms could not be loaded right now'}
              </p>
              <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted">
                {featuredResult.ok
                  ? 'Approved rooms will appear here as soon as owners publish them around campus.'
                  : 'Open the browse page to try again, or come back in a moment.'}
              </p>
              <Link
                href="/listings"
                className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-accent-foreground transition hover:bg-dawn focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              >
                Open browse
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          )}

          <p className="mt-6 text-xs text-muted">
            Every room is reviewed by Roomi before it appears here.
          </p>
        </div>
      </section>

      <BubbleHighlights />

      <section
        aria-labelledby="why-heading"
        className="relative overflow-hidden border-t border-foreground/10 py-20 sm:py-28"
      >
        <div
          aria-hidden
          className="pointer-events-none absolute -right-40 top-10 size-[28rem] rounded-full bg-accent/10 blur-3xl"
        />
        <div className="relative mx-auto grid w-full max-w-[1160px] gap-12 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
              Why Roomi
            </p>
            <h2
              id="why-heading"
              className="mt-3 max-w-sm text-balance font-display text-[clamp(2rem,3.5vw,2.8rem)] font-medium leading-[1.05] tracking-[-0.03em]"
            >
              Built around how students <em className="italic text-accent">actually move.</em>
            </h2>
            <p className="mt-5 max-w-sm text-sm leading-7 text-muted">
              Not another classifieds board. Roomi is a small, verified map of the streets around
              your campus — built by a student who has done the 8 a.m. scramble.
            </p>
            <p className="mt-6 inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-surface/60 px-3.5 py-1.5 text-xs text-muted">
              <GraduationCap className="size-4 text-accent" aria-hidden />
              Free for students. Always.
            </p>
          </div>

          <ol className="divide-y divide-foreground/10 border-y border-foreground/10">
            {PROMISES.map((promise, index) => {
              const Icon = promise.icon
              return (
                <li
                  key={promise.title}
                  className="grid grid-cols-[auto_1fr] gap-4 py-6 sm:gap-6 sm:py-7"
                >
                  <div className="flex flex-col items-center gap-3">
                    <span className="grid size-11 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <span className="text-[10px] font-semibold tracking-[0.2em] text-muted/70">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-display text-xl font-medium leading-tight tracking-[-0.02em] sm:text-2xl">
                      {promise.title}
                    </h3>
                    <p className="mt-2 max-w-xl text-sm leading-7 text-muted">{promise.body}</p>
                  </div>
                </li>
              )
            })}
          </ol>
        </div>
      </section>

      <section aria-labelledby="cta-heading" className="relative pb-20 sm:pb-28">
        <div className="mx-auto w-full max-w-[1160px] px-5 sm:px-8">
          <div className="relative overflow-hidden rounded-[1.75rem] border border-foreground/15 bg-[radial-gradient(ellipse_at_50%_-20%,rgba(232,117,87,0.26)_0%,#211712_52%,#17100d_100%)] px-6 py-14 text-center shadow-[0_40px_90px_-50px_rgba(0,0,0,0.85)] sm:px-12 sm:py-20">
            <div aria-hidden className="pointer-events-none absolute inset-0">
              <span className="absolute left-[12%] top-[24%] size-1.5 rounded-full bg-accent" />
              <span className="absolute left-[22%] top-[64%] size-1 rounded-full bg-foreground/20" />
              <span className="absolute right-[16%] top-[30%] size-1 rounded-full bg-foreground/25" />
              <span className="absolute bottom-[18%] right-[8%] size-24 rounded-full bg-accent/20 blur-2xl" />
            </div>

            <p className="relative text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
              {siteConfig.primaryCollege.shortName} · {siteConfig.primaryCollege.city}
            </p>
            <h2
              id="cta-heading"
              className="relative mx-auto mt-4 max-w-2xl text-balance font-display text-[clamp(2.4rem,5.5vw,4rem)] font-medium leading-[1.02] tracking-[-0.04em]"
            >
              Your room is <em className="italic text-accent">waiting.</em>
            </h2>
            <p className="relative mx-auto mt-4 max-w-lg text-sm leading-7 text-muted sm:text-base">
              Browse live, verified rooms around campus, filter by what actually matters to you and
              save your shortlist for later.
            </p>
            <div className="relative mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <MagneticLink href="/listings">Explore rooms</MagneticLink>
              <Link
                href="/about"
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-foreground/25 px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
              >
                Read our story
              </Link>
            </div>
            <p className="relative mt-5 inline-flex items-center gap-1.5 text-[11px] text-muted">
              <span className="size-1.5 rounded-full bg-accent" aria-hidden />
              No broker fees · Free for students · Verified listings
            </p>
          </div>
        </div>
      </section>
    </>
  )
}
