import type { Metadata } from 'next'
import Link from 'next/link'
import {
  BellPlus,
  Clock,
  Compass,
  Heart,
  Search,
  SearchX,
  Sparkles,
  Store,
} from 'lucide-react'
import {
  AMENITY_KEYS,
  GENDERS,
  LISTING_TYPES,
  LISTING_TYPE_LABELS,
} from '@roomi/shared'

import { FeedbackMessage } from '@/components/dashboard/feedback'
import { ListingTile } from '@/components/dashboard/listing-tile'
import { Pagination } from '@/components/dashboard/pagination'
import {
  ActionLink,
  DashboardPageHeader,
  EmptyState,
  Panel,
  SectionError,
  buttonClass,
} from '@/components/dashboard/ui'
import { FormMessage } from '@/components/ui/form-message'
import { inputClass, labelClass } from '@/components/ui/form-field'
import { requireRole } from '@/lib/auth/session'
import {
  DASHBOARD_PAGE_SIZE,
  firstValue,
  pageRange,
  parsePage,
  readFeedback,
} from '@/lib/dashboard'
import {
  PUBLIC_LISTING_COLUMNS,
  sanitizeSearchText,
  type PublicListingRow,
} from '@/lib/dashboard-data'
import { formatRent } from '@/lib/format'

export const metadata: Metadata = {
  title: 'Student home',
  description: 'Search rooms near your campus, pick up where you left off and see new matches.',
}

const BUDGET_OPTIONS = [
  { value: '', label: 'Any budget' },
  { value: '6000', label: 'Up to ₹6,000' },
  { value: '9000', label: 'Up to ₹9,000' },
  { value: '12000', label: 'Up to ₹12,000' },
  { value: '18000', label: 'Up to ₹18,000' },
  { value: '25000', label: 'Up to ₹25,000' },
] as const

interface HomeFilters {
  q: string
  area: string
  maxRent: number | undefined
  type: (typeof LISTING_TYPES)[number] | undefined
  gender: (typeof GENDERS)[number] | undefined
  page: number
}

function buildHref(filters: Omit<HomeFilters, 'page'>, page?: number) {
  const params = new URLSearchParams()
  if (filters.q) params.set('q', filters.q)
  if (filters.area) params.set('area', filters.area)
  if (filters.maxRent) params.set('maxRent', String(filters.maxRent))
  if (filters.type) params.set('type', filters.type)
  if (filters.gender) params.set('gender', filters.gender)
  if (page && page > 1) params.set('page', String(page))
  const query = params.toString()
  return query ? `/student?${query}` : '/student'
}

type EmbeddedListing = PublicListingRow | PublicListingRow[] | null

function singleListing(value: EmbeddedListing | undefined): PublicListingRow | null {
  if (!value) return null
  if (Array.isArray(value)) return value[0] ?? null
  return value
}

interface SavedSearchRow {
  id: string
  name: string
  area: string | null
  min_rent: number | null
  max_rent: number | null
  gender: (typeof GENDERS)[number] | null
  amenities: string[] | null
}

export default async function StudentHomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase, user, viewer } = await requireRole('student', '/student')

  const q = sanitizeSearchText(firstValue(params.q)).replace(/[%_\\]/g, '').slice(0, 60)
  const area = sanitizeSearchText(firstValue(params.area)).slice(0, 60)
  const rawMaxRent = Number(firstValue(params.maxRent) ?? '')
  const maxRent =
    Number.isFinite(rawMaxRent) && rawMaxRent >= 1000 && rawMaxRent <= 300000
      ? Math.floor(rawMaxRent)
      : undefined
  const rawType = firstValue(params.type)
  const type = LISTING_TYPES.includes(rawType as never)
    ? (rawType as (typeof LISTING_TYPES)[number])
    : undefined
  const rawGender = firstValue(params.gender)
  const gender = GENDERS.includes(rawGender as never)
    ? (rawGender as (typeof GENDERS)[number])
    : undefined

  const activeFilters = { q, area, maxRent, type, gender }
  const hasFilters = Boolean(q || area || maxRent || type || gender)
  const feedback = readFeedback(params, {
    success: {
      onboarded: 'Welcome to Roomi. Your student workspace is ready.',
      saved: 'Room saved to your shortlist.',
    },
    error: {
      save: 'We could not save that room. Please try again.',
    },
  })

  // Area suggestions come from live listings so they stay data-driven.
  const { data: areaRows } = await supabase
    .from('listings')
    .select('area')
    .eq('status', 'approved')
    .eq('is_demo', false)
    .order('created_at', { ascending: false })
    .limit(100)
  const areaOptions = Array.from(
    new Set((areaRows ?? []).map((row) => (row as { area: string }).area).filter(Boolean)),
  ).slice(0, 12)

  const firstName = viewer.fullName.trim().split(/\s+/)[0] || 'there'

  return (
    <div className="space-y-10">
      <DashboardPageHeader
        kicker="Student home"
        title={
          <>
            Find your next room, <em className="italic text-accent">{firstName}.</em>
          </>
        }
        description="Search live rooms around campus, pick up where you left off and let your saved searches bring new matches to you."
        actions={
          <ActionLink href="/student/alerts" variant="secondary">
            <BellPlus className="size-4" aria-hidden />
            Manage alerts
          </ActionLink>
        }
      />

      <FeedbackMessage feedback={feedback} />

      <Panel>
        <form method="get" action="/student" className="space-y-5" role="search">
          <div>
            <label htmlFor="student-search" className={labelClass}>
              Search rooms
            </label>
            <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
              <div className="relative min-w-0 flex-1">
                <Search
                  className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted"
                  aria-hidden
                />
                <input
                  id="student-search"
                  name="q"
                  type="search"
                  defaultValue={q}
                  maxLength={60}
                  placeholder="Try &quot;Ramapuram&quot;, &quot;single room&quot; or a landmark"
                  className={`${inputClass} pl-11`}
                />
              </div>
              <button type="submit" className={buttonClass('primary', 'shrink-0')}>
                <Search className="size-4" aria-hidden />
                Search rooms
              </button>
            </div>
          </div>

          <fieldset>
            <legend className={labelClass}>Quick filters</legend>
            <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="student-filter-area" className="sr-only">
                  Area
                </label>
                <input
                  id="student-filter-area"
                  name="area"
                  type="text"
                  list="student-area-options"
                  defaultValue={area}
                  maxLength={60}
                  placeholder="Area (e.g. Ramapuram)"
                  className={inputClass}
                />
                <datalist id="student-area-options">
                  {areaOptions.map((option) => (
                    <option key={option} value={option} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="student-filter-budget" className="sr-only">
                  Maximum rent
                </label>
                <select
                  id="student-filter-budget"
                  name="maxRent"
                  defaultValue={maxRent ? String(maxRent) : ''}
                  className={inputClass}
                >
                  {BUDGET_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="student-filter-type" className="sr-only">
                  Property type
                </label>
                <select
                  id="student-filter-type"
                  name="type"
                  defaultValue={type ?? ''}
                  className={inputClass}
                >
                  <option value="">Any type</option>
                  {LISTING_TYPES.map((value) => (
                    <option key={value} value={value}>
                      {LISTING_TYPE_LABELS[value]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="student-filter-gender" className="sr-only">
                  Who can stay
                </label>
                <select
                  id="student-filter-gender"
                  name="gender"
                  defaultValue={gender ?? ''}
                  className={inputClass}
                >
                  <option value="">Any gender</option>
                  {GENDERS.map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </fieldset>

          {hasFilters ? (
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/student"
                className="text-xs font-semibold text-muted underline underline-offset-4 hover:text-foreground"
              >
                Clear filters
              </Link>
            </div>
          ) : null}
        </form>
      </Panel>

      {hasFilters ? (
        <SearchResults
          supabase={supabase}
          filters={activeFilters}
          rawPage={firstValue(params.page)}
        />
      ) : (
        <DefaultFeed supabase={supabase} userId={user.id} />
      )}
    </div>
  )
}

async function SearchResults({
  supabase,
  filters,
  rawPage,
}: {
  supabase: Awaited<ReturnType<typeof requireRole>>['supabase']
  filters: Omit<HomeFilters, 'page'>
  rawPage: string | undefined
}) {
  const page = parsePage(rawPage)
  const { from, to } = pageRange(page, DASHBOARD_PAGE_SIZE)

  let query = supabase
    .from('listings')
    .select(PUBLIC_LISTING_COLUMNS, { count: 'exact' })
    .eq('status', 'approved')
    .eq('is_demo', false)

  if (filters.q) {
    const term = `%${filters.q}%`
    const termLower = filters.q.toLowerCase()
    const clauses = [`title.ilike.${term}`, `area.ilike.${term}`, `description.ilike.${term}`]
    const typeMatch = LISTING_TYPES.find((value) => value.toLowerCase() === termLower)
    const genderMatch = GENDERS.find((value) => value.toLowerCase() === termLower)
    if (typeMatch) clauses.push(`type.eq.${typeMatch}`)
    if (genderMatch) clauses.push(`gender.eq.${genderMatch}`)
    query = query.or(clauses.join(','))
  }
  if (filters.area) query = query.ilike('area', `%${filters.area}%`)
  if (filters.maxRent) query = query.lte('monthly_rent', filters.maxRent)
  if (filters.type) query = query.eq('type', filters.type)
  if (filters.gender) query = query.eq('gender', filters.gender)

  const { data, error, count } = await query
    .order('is_featured', { ascending: false })
    .order('created_at', { ascending: false })
    .range(from, to)

  if (error) {
    console.error('[student/home] search query failed:', error.code)
    return (
      <section aria-label="Search results">
        <SectionError>
          We could not search rooms right now. Refresh the page or try again in a moment.
        </SectionError>
      </section>
    )
  }

  const listings = (data ?? []) as unknown as PublicListingRow[]
  const total = count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / DASHBOARD_PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)

  const activeLabels = [
    filters.q ? `“${filters.q}”` : null,
    filters.area ? `in ${filters.area}` : null,
    filters.maxRent ? `under ${formatRent(filters.maxRent)}` : null,
    filters.type ? LISTING_TYPE_LABELS[filters.type] : null,
    filters.gender ?? null,
  ].filter(Boolean)

  return (
    <section aria-labelledby="search-results-heading" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
            Search results
          </p>
          <h2
            id="search-results-heading"
            className="mt-2 font-display text-3xl font-medium leading-tight tracking-[-0.03em]"
          >
            {total} room{total === 1 ? '' : 's'} found
          </h2>
          {activeLabels.length > 0 ? (
            <p className="mt-1.5 text-xs text-muted">{activeLabels.join(' · ')}</p>
          ) : null}
        </div>
        <Link
          href="/student"
          className="text-xs font-semibold text-muted underline underline-offset-4 hover:text-foreground"
        >
          Back to your feed
        </Link>
      </div>

      {listings.length === 0 ? (
        <EmptyState
          icon={<SearchX className="size-5" aria-hidden />}
          title="No rooms match those filters yet"
          description="Try a wider budget, a nearby area or remove a filter. You can also save this search as an alert and we will tell you when a room matches."
          action={
            <>
              <Link href="/student" className={buttonClass('primary')}>
                Clear filters
              </Link>
              <ActionLink href="/student/alerts" variant="secondary">
                <BellPlus className="size-4" aria-hidden />
                Create an alert
              </ActionLink>
            </>
          }
        />
      ) : (
        <>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {listings.map((listing) => (
              <li key={listing.id} className="min-w-0">
                <ListingTile
                  listing={listing}
                  href={`/listings/${listing.id}`}
                  badges={
                    listing.is_available && listing.vacant_beds > 0
                      ? []
                      : [{ label: 'Unavailable', tone: 'warning' }]
                  }
                />
              </li>
            ))}
          </ul>
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            makeHref={(target) => buildHref(filters, target)}
            ariaLabel="Search results pagination"
          />
        </>
      )}
    </section>
  )
}

async function DefaultFeed({
  supabase,
  userId,
}: {
  supabase: Awaited<ReturnType<typeof requireRole>>['supabase']
  userId: string
}) {
  const [recentResult, searchesResult, savedResult] = await Promise.all([
    supabase
      .from('listing_events')
      .select(`created_at, listings(${PUBLIC_LISTING_COLUMNS})`)
      .eq('user_id', userId)
      .eq('event_type', 'view')
      .order('created_at', { ascending: false })
      .limit(40),
    supabase
      .from('saved_searches')
      .select('id, name, area, min_rent, max_rent, gender, amenities')
      .eq('user_id', userId)
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(3),
    supabase
      .from('saved_listings')
      .select(`saved_at, listings(${PUBLIC_LISTING_COLUMNS})`)
      .eq('user_id', userId)
      .order('saved_at', { ascending: false })
      .limit(12),
  ])

  const recentListings: PublicListingRow[] = []
  const seenRecent = new Set<string>()
  for (const row of (recentResult.data ?? []) as Array<{ listings: EmbeddedListing }>) {
    const listing = singleListing(row.listings)
    if (!listing || seenRecent.has(listing.id)) continue
    seenRecent.add(listing.id)
    recentListings.push(listing)
    if (recentListings.length >= 4) break
  }

  const savedListings = ((savedResult.data ?? []) as Array<{ listings: EmbeddedListing }>)
    .map((row) => singleListing(row.listings))
    .filter((listing): listing is PublicListingRow => Boolean(listing))

  const activeSearches = (searchesResult.data ?? []) as unknown as SavedSearchRow[]

  // "New near you": rooms matching each active saved search.
  const savedSearchMatches = await Promise.all(
    activeSearches.map(async (search) => {
      let query = supabase
        .from('listings')
        .select(PUBLIC_LISTING_COLUMNS)
        .eq('status', 'approved')
        .eq('is_demo', false)
        .eq('is_available', true)
        .gt('vacant_beds', 0)

      if (search.area) {
        const safeArea = sanitizeSearchText(search.area).replace(/[%_\\]/g, '')
        if (safeArea) query = query.ilike('area', `%${safeArea}%`)
      }
      if (search.min_rent) query = query.gte('monthly_rent', search.min_rent)
      if (search.max_rent) query = query.lte('monthly_rent', search.max_rent)
      if (search.gender) query = query.eq('gender', search.gender)
      for (const amenity of (search.amenities ?? []).filter((key) =>
        (AMENITY_KEYS as readonly string[]).includes(key),
      )) {
        query = query.eq(amenity, true)
      }

      const { data, error } = await query
        .order('is_featured', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(3)
      if (error) {
        console.error('[student/home] saved search match query failed:', error.code)
      }
      return { search, listings: (data ?? []) as unknown as PublicListingRow[] }
    }),
  )

  // "Recommended": same area and similar budget to the latest saved room, or
  // fresh rooms if nothing is saved yet.
  const anchor = savedListings[0]
  let recommended: PublicListingRow[] = []
  let recommendedError = false
  if (anchor) {
    const { data, error } = await supabase
      .from('listings')
      .select(PUBLIC_LISTING_COLUMNS)
      .eq('status', 'approved')
      .eq('is_demo', false)
      .eq('is_available', true)
      .gt('vacant_beds', 0)
      .eq('area', anchor.area)
      .gte('monthly_rent', Math.max(500, anchor.monthly_rent - 3000))
      .lte('monthly_rent', anchor.monthly_rent + 3000)
      .neq('id', anchor.id)
      .order('is_featured', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(6)
    if (error) {
      console.error('[student/home] recommended query failed:', error.code)
      recommendedError = true
    } else {
      recommended = (data ?? []) as unknown as PublicListingRow[]
    }
  }
  if (recommended.length === 0 && !recommendedError) {
    const { data, error } = await supabase
      .from('listings')
      .select(PUBLIC_LISTING_COLUMNS)
      .eq('status', 'approved')
      .eq('is_demo', false)
      .eq('is_available', true)
      .gt('vacant_beds', 0)
      .order('is_featured', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(6)
    if (error) {
      console.error('[student/home] fallback query failed:', error.code)
      recommendedError = true
    } else {
      recommended = ((data ?? []) as unknown as PublicListingRow[]).filter(
        (listing) => listing.id !== anchor?.id,
      )
    }
  }

  return (
    <div className="space-y-10">
      <section aria-labelledby="recommended-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
              <Heart className="size-3.5" aria-hidden />
              {anchor ? `Because you saved in ${anchor.area}` : 'Recommended for you'}
            </p>
            <h2
              id="recommended-heading"
              className="mt-1.5 font-display text-2xl font-medium leading-tight tracking-[-0.025em]"
            >
              {anchor ? 'Similar rooms and budget' : 'Fresh rooms near campus'}
            </h2>
          </div>
          <Link
            href="/listings"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted underline underline-offset-4 hover:text-foreground"
          >
            <Compass className="size-3.5" aria-hidden />
            Browse all rooms
          </Link>
        </div>

        {recommendedError ? (
          <SectionError>
            Recommended rooms could not be loaded right now. Refresh to try again.
          </SectionError>
        ) : recommended.length === 0 ? (
          <EmptyState
            icon={<Store className="size-5" aria-hidden />}
            title="No live rooms to recommend yet"
            description="As soon as owners publish approved rooms around your campus, they will appear here."
            action={<ActionLink href="/listings">Browse rooms</ActionLink>}
          />
        ) : (
          <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {recommended.map((listing) => (
              <li key={listing.id} className="min-w-0">
                <ListingTile listing={listing} href={`/listings/${listing.id}`} />
              </li>
            ))}
          </ul>
        )}
      </section>

      {recentResult.error ? (
        <SectionError>
          Recently viewed rooms could not be loaded right now. Refresh to try again.
        </SectionError>
      ) : recentListings.length > 0 ? (
        <section aria-labelledby="recently-viewed-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="inline-flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
                <Clock className="size-3.5" aria-hidden />
                Pick up where you left off
              </p>
              <h2
                id="recently-viewed-heading"
                className="mt-1.5 font-display text-2xl font-medium leading-tight tracking-[-0.025em]"
              >
                Recently viewed
              </h2>
            </div>
            <Link
              href="/student/recently-viewed"
              className="text-xs font-semibold text-muted underline underline-offset-4 hover:text-foreground"
            >
              See all recently viewed
            </Link>
          </div>
          <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {recentListings.map((listing) => (
              <li key={listing.id} className="min-w-0">
                <ListingTile listing={listing} href={`/listings/${listing.id}`} />
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section aria-labelledby="recently-viewed-heading">
          <h2
            id="recently-viewed-heading"
            className="font-display text-2xl font-medium leading-tight tracking-[-0.025em]"
          >
            Recently viewed
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Rooms you open will appear here so you can compare them later.{' '}
            <Link
              href="/listings"
              className="font-semibold text-accent-strong underline underline-offset-4 hover:text-foreground"
            >
              Start browsing rooms
            </Link>
          </p>
        </section>
      )}

      <section aria-labelledby="saved-search-matches-heading" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
              <Sparkles className="size-3.5" aria-hidden />
              New near you
            </p>
            <h2
              id="saved-search-matches-heading"
              className="mt-1.5 font-display text-2xl font-medium leading-tight tracking-[-0.025em]"
            >
              Fresh matches from your alerts
            </h2>
          </div>
          <Link
            href="/student/alerts"
            className="text-xs font-semibold text-muted underline underline-offset-4 hover:text-foreground"
          >
            {activeSearches.length > 0 ? 'Manage alerts' : 'Create an alert'}
          </Link>
        </div>

        {searchesResult.error ? (
          <SectionError>
            Your saved searches could not be loaded right now. Refresh to try again.
          </SectionError>
        ) : activeSearches.length === 0 ? (
          <EmptyState
            icon={<BellPlus className="size-5" aria-hidden />}
            title="Let new rooms come to you"
            description="Save your budget, preferred area and must-have amenities as an alert. When an owner lists a matching room, it will show up here."
            action={
              <ActionLink href="/student/alerts">
                <BellPlus className="size-4" aria-hidden />
                Create an alert
              </ActionLink>
            }
          />
        ) : (
          <div className="space-y-6">
            {savedSearchMatches.map(({ search, listings }) => {
              const summary = [
                search.area || 'Any area',
                search.min_rent || search.max_rent
                  ? `${search.min_rent ? formatRent(search.min_rent) : 'Any'} – ${
                      search.max_rent ? formatRent(search.max_rent) : 'Any'
                    }`
                  : 'Any budget',
                search.gender ?? 'Any gender',
              ].join(' · ')
              const seeMatchesParams = new URLSearchParams()
              if (search.area) seeMatchesParams.set('area', search.area)
              if (search.max_rent) seeMatchesParams.set('maxRent', String(search.max_rent))
              if (search.gender) seeMatchesParams.set('gender', search.gender)
              const seeMatchesHref = `/student${seeMatchesParams.size ? `?${seeMatchesParams.toString()}` : ''}`
              return (
                <Panel key={search.id} as="article">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-xl font-medium leading-tight tracking-[-0.02em]">
                        {search.name}
                      </h3>
                      <p className="mt-1 text-xs text-muted">{summary}</p>
                    </div>
                    <Link
                      href={seeMatchesHref}
                      className="text-xs font-semibold text-accent-strong underline underline-offset-4 hover:text-foreground"
                    >
                      See all matches
                    </Link>
                  </div>
                  {listings.length === 0 ? (
                    <p className="mt-4 rounded-2xl border border-dashed border-foreground/20 bg-background/35 px-4 py-5 text-sm text-muted">
                      No live rooms match this alert right now. We will notify you as soon as one
                      is listed.
                    </p>
                  ) : (
                    <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                      {listings.map((listing) => (
                        <li key={listing.id} className="min-w-0">
                          <ListingTile listing={listing} href={`/listings/${listing.id}`} />
                        </li>
                      ))}
                    </ul>
                  )}
                </Panel>
              )
            })}
          </div>
        )}
      </section>

      <FormMessage tone="info">
        Rent, deposit and availability shown here come from the owner&apos;s live listing. Always
        visit the room and confirm details before paying.
      </FormMessage>
    </div>
  )
}
