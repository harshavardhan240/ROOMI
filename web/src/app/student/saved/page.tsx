import type { Metadata } from 'next'
import Link from 'next/link'
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  Columns3,
  Heart,
  Search,
  X,
} from 'lucide-react'
import { AMENITIES, LISTING_TYPE_LABELS, type AmenityKey } from '@roomi/shared'

import { FeedbackMessage } from '@/components/dashboard/feedback'
import { ListingPhoto, ListingTile } from '@/components/dashboard/listing-tile'
import { Pagination } from '@/components/dashboard/pagination'
import { RemoveSavedButton } from '@/components/dashboard/save-listing-button'
import {
  ActionLink,
  DashboardPageHeader,
  EmptyState,
  Panel,
  Pill,
  SectionError,
  buttonClass,
} from '@/components/dashboard/ui'
import { SavedCompareSelector, type CompareOption } from '@/components/student/saved-compare'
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
  formatDistance,
  listingAmenityKeys,
  type PublicListingRow,
} from '@/lib/dashboard-data'
import { formatRent } from '@/lib/format'

export const metadata: Metadata = {
  title: 'Saved rooms',
  description: 'Your shortlisted rooms with rent, distance and availability changes, plus side-by-side comparison.',
}

type EmbeddedListing = PublicListingRow | PublicListingRow[] | null

interface SavedRow {
  listing_id: string
  saved_at: string
  price_at_save: number | null
  listings: EmbeddedListing
}

function singleListing(value: EmbeddedListing | undefined): PublicListingRow | null {
  if (!value) return null
  if (Array.isArray(value)) return value[0] ?? null
  return value
}

function compareHref(ids: string[]) {
  return ids.length > 0
    ? `/student/saved?compare=${encodeURIComponent(ids.join(','))}#compare`
    : '/student/saved#compare'
}

export default async function StudentSavedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase, user } = await requireRole('student', '/student/saved')

  const page = parsePage(firstValue(params.page))
  const { from, to } = pageRange(page, DASHBOARD_PAGE_SIZE)

  const feedback = readFeedback(params, {
    success: {
      removed: 'Room removed from your saved list.',
      saved: 'Room saved to your shortlist.',
    },
    error: {
      remove: 'We could not remove that room. Please try again.',
      save: 'We could not save that room. Please try again.',
      invalid: 'That room could not be found.',
      unavailable: 'That room is no longer available to save.',
    },
  })

  const [savedResult, allSavedResult] = await Promise.all([
    supabase
      .from('saved_listings')
      .select(`listing_id, saved_at, price_at_save, listings(${PUBLIC_LISTING_COLUMNS})`, {
        count: 'exact',
      })
      .eq('user_id', user.id)
      .order('saved_at', { ascending: false })
      .range(from, to),
    supabase
      .from('saved_listings')
      .select('listing_id, listings(id, title, area)')
      .eq('user_id', user.id)
      .order('saved_at', { ascending: false })
      .limit(50),
  ])

  const rows = (savedResult.data ?? []) as unknown as SavedRow[]
  const total = savedResult.count ?? 0
  const totalPages = Math.max(1, Math.ceil(total / DASHBOARD_PAGE_SIZE))

  const options: CompareOption[] = (
    (allSavedResult.data ?? []) as unknown as Array<{
      listing_id: string
      listings: { id: string; title: string; area: string } | Array<{ id: string; title: string; area: string }> | null
    }>
  )
    .map((row) => {
      const listing = Array.isArray(row.listings) ? row.listings[0] : row.listings
      return listing ? { id: row.listing_id, title: listing.title, area: listing.area } : null
    })
    .filter((option): option is CompareOption => Boolean(option))

  const optionIds = new Set(options.map((option) => option.id))
  const rawCompare = firstValue(params.compare) ?? ''
  const compareIds = Array.from(
    new Set(
      rawCompare
        .split(',')
        .map((value) => value.trim())
        .filter((value) => optionIds.has(value)),
    ),
  ).slice(0, 3)

  let compareListings: PublicListingRow[] = []
  let compareError = false
  if (compareIds.length >= 2) {
    const { data: compareData, error: compareQueryError } = await supabase
      .from('listings')
      .select(PUBLIC_LISTING_COLUMNS)
      .in('id', compareIds)
      .eq('status', 'approved')
    if (compareQueryError) {
      console.error('[student/saved] compare query failed:', compareQueryError.code)
      compareError = true
    } else {
      const byId = new Map(
        ((compareData ?? []) as unknown as PublicListingRow[]).map((listing) => [
          listing.id,
          listing,
        ]),
      )
      compareListings = compareIds
        .map((id) => byId.get(id))
        .filter((listing): listing is PublicListingRow => Boolean(listing))
    }
  }

  const makePageHref = (target: number) => {
    const next = new URLSearchParams()
    if (target > 1) next.set('page', String(target))
    if (compareIds.length >= 2) next.set('compare', compareIds.join(','))
    const query = next.toString()
    return query ? `/student/saved?${query}` : '/student/saved'
  }

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="Saved rooms"
        title={
          <>
            Your shortlist, <em className="italic text-accent">side by side.</em>
          </>
        }
        description="Keep the rooms you like in one place. We flag rent changes and rooms that are no longer available, and you can compare up to three at once."
        actions={
          <>
            <ActionLink href="/student" variant="secondary">
              <Search className="size-4" aria-hidden />
              Find more rooms
            </ActionLink>
          </>
        }
      />

      <FeedbackMessage feedback={feedback} />

      {savedResult.error ? (
        <SectionError>
          We could not load your saved rooms right now. Refresh the page to try again.
        </SectionError>
      ) : total === 0 ? (
        <EmptyState
          icon={<Heart className="size-5" aria-hidden />}
          title="No saved rooms yet"
          description="When you see a room you like, tap Save room. It will wait for you here with its current rent and availability."
          action={
            <>
              <ActionLink href="/student">
                <Search className="size-4" aria-hidden />
                Browse your feed
              </ActionLink>
              <ActionLink href="/listings" variant="secondary">
                Browse rooms
              </ActionLink>
            </>
          }
        />
      ) : (
        <>
          <SavedCompareSelector options={options} initialSelected={compareIds} />

          <section aria-labelledby="saved-list-heading">
            <h2
              id="saved-list-heading"
              className="font-display text-2xl font-medium leading-tight tracking-[-0.025em]"
            >
              {total} saved room{total === 1 ? '' : 's'}
            </h2>
            <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {rows.map((row) => {
                const listing = singleListing(row.listings)
                if (!listing) {
                  return (
                    <li key={row.listing_id} className="min-w-0">
                      <article className="flex h-full flex-col rounded-[1.75rem] border border-foreground/10 bg-surface/85 p-5">
                        <AlertTriangle className="size-5 text-warning" aria-hidden />
                        <h3 className="mt-3 font-display text-xl font-medium leading-tight">
                          This room is no longer public
                        </h3>
                        <p className="mt-2 text-xs leading-6 text-muted">
                          The owner may have taken the listing down, or Roomi hid it while
                          checking details.
                        </p>
                        <div className="mt-auto pt-4">
                          <RemoveSavedButton listingId={row.listing_id} returnTo="/student/saved" />
                        </div>
                      </article>
                    </li>
                  )
                }

                const unavailable = !listing.is_available || listing.vacant_beds === 0
                const priceChanged =
                  row.price_at_save !== null && listing.monthly_rent !== row.price_at_save
                const filtered = compareIds.filter((id) => id !== listing.id)
                const picked = compareIds.includes(listing.id)
                const badges: Array<{ label: string; tone?: 'warning' | 'danger' | 'accent' }> = []
                if (unavailable) badges.push({ label: 'Unavailable', tone: 'warning' })
                if (priceChanged) badges.push({ label: 'Price changed', tone: 'warning' })

                return (
                  <li key={row.listing_id} className="min-w-0">
                    <ListingTile
                      listing={listing}
                      href={`/listings/${listing.id}`}
                      badges={badges}
                      priceNote={
                        priceChanged
                          ? `Rent was ${formatRent(row.price_at_save ?? 0)} when you saved it`
                          : unavailable
                            ? 'Owner marked this room as filled or unavailable'
                            : null
                      }
                      actions={
                        <>
                          <Link href={`/listings/${listing.id}`} className={buttonClass('secondary')}>
                            <ArrowUpRight className="size-3.5" aria-hidden />
                            View room
                          </Link>
                          <RemoveSavedButton listingId={listing.id} returnTo="/student/saved" />
                          {picked ? (
                            <Link
                              href={compareHref(filtered)}
                              className="text-xs font-semibold text-accent-strong underline underline-offset-4 hover:text-foreground"
                            >
                              In comparison · remove
                            </Link>
                          ) : null}
                        </>
                      }
                      footer={
                        <span>
                          Distance {formatDistance(listing)} ·{' '}
                          {listing.vacant_beds > 0
                            ? `${listing.vacant_beds} bed${listing.vacant_beds === 1 ? '' : 's'} vacant`
                            : 'Fully occupied'}
                        </span>
                      }
                    />
                  </li>
                )
              })}
            </ul>
            <Pagination
              page={Math.min(page, totalPages)}
              totalPages={totalPages}
              makeHref={makePageHref}
              ariaLabel="Saved rooms pagination"
            />
          </section>

          <section id="compare" aria-labelledby="compare-heading" className="scroll-mt-28">
            <Panel>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="inline-flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
                    <Columns3 className="size-3.5" aria-hidden />
                    Compare
                  </p>
                  <h2
                    id="compare-heading"
                    className="mt-1.5 font-display text-2xl font-medium leading-tight tracking-[-0.025em]"
                  >
                    {compareIds.length >= 2 ? 'Side-by-side comparison' : 'Pick rooms to compare'}
                  </h2>
                </div>
                {compareIds.length >= 2 ? (
                  <Link
                    href="/student/saved"
                    className="text-xs font-semibold text-muted underline underline-offset-4 hover:text-foreground"
                  >
                    Clear comparison
                  </Link>
                ) : null}
              </div>

              {compareError ? (
                <div className="mt-4">
                  <SectionError>
                    We could not load the comparison right now. Refresh the page to try again.
                  </SectionError>
                </div>
              ) : compareListings.length < 2 ? (
                <p className="mt-4 rounded-2xl border border-dashed border-foreground/20 bg-background/35 px-4 py-6 text-sm leading-6 text-muted">
                  Tick two or three saved rooms in the selector above, then choose Compare to see
                  rent, deposit, amenities and distance next to each other.
                </p>
              ) : (
                <div
                  role="region"
                  aria-label="Room comparison table"
                  tabIndex={0}
                  className="mt-5 overflow-x-auto rounded-2xl border border-foreground/10"
                >
                  <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="bg-background/50">
                        <th scope="col" className="w-36 px-4 py-3 text-xs font-semibold text-muted">
                          Room
                        </th>
                        {compareListings.map((listing) => (
                          <th key={listing.id} scope="col" className="min-w-48 px-4 py-4 align-top">
                            <div className="relative aspect-[4/3] w-full max-w-48 overflow-hidden rounded-xl bg-surface-raised">
                              <ListingPhoto listing={listing} />
                            </div>
                            <Link
                              href={`/listings/${listing.id}`}
                              className="mt-3 block font-display text-lg font-medium leading-tight hover:text-accent-strong"
                            >
                              {listing.title}
                            </Link>
                            <p className="mt-1 text-xs font-normal text-muted">
                              {listing.area} · {LISTING_TYPE_LABELS[listing.type] ?? listing.type}
                            </p>
                            <Link
                              href={compareHref(compareIds.filter((id) => id !== listing.id))}
                              className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-muted underline underline-offset-4 hover:text-foreground"
                              aria-label={`Remove ${listing.title} from comparison`}
                            >
                              <X className="size-3" aria-hidden />
                              Remove
                            </Link>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-foreground/10">
                      <tr>
                        <th scope="row" className="px-4 py-3 text-xs font-semibold text-muted">
                          Monthly rent
                        </th>
                        {compareListings.map((listing) => (
                          <td key={listing.id} className="px-4 py-3 font-display text-xl font-medium text-foreground">
                            {formatRent(listing.monthly_rent)}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <th scope="row" className="px-4 py-3 text-xs font-semibold text-muted">
                          Deposit
                        </th>
                        {compareListings.map((listing) => (
                          <td key={listing.id} className="px-4 py-3 text-foreground/90">
                            {formatRent(listing.deposit)}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <th scope="row" className="px-4 py-3 text-xs font-semibold text-muted">
                          Availability
                        </th>
                        {compareListings.map((listing) => (
                          <td key={listing.id} className="px-4 py-3">
                            {listing.is_available && listing.vacant_beds > 0 ? (
                              <Pill tone="success">
                                <CheckCircle2 className="size-3" aria-hidden />
                                {listing.vacant_beds} vacant
                              </Pill>
                            ) : (
                              <Pill tone="warning">Unavailable</Pill>
                            )}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <th scope="row" className="px-4 py-3 text-xs font-semibold text-muted">
                          Distance
                        </th>
                        {compareListings.map((listing) => (
                          <td key={listing.id} className="px-4 py-3 text-foreground/90">
                            {formatDistance(listing)}
                          </td>
                        ))}
                      </tr>
                      <tr>
                        <th scope="row" className="px-4 py-3 text-xs font-semibold text-muted">
                          Amenities
                        </th>
                        {compareListings.map((listing) => {
                          const keys = listingAmenityKeys(listing)
                          return (
                            <td key={listing.id} className="px-4 py-3 align-top">
                              {keys.length === 0 ? (
                                <span className="text-xs text-muted">None listed</span>
                              ) : (
                                <ul className="flex flex-wrap gap-1.5">
                                  {AMENITIES.filter((amenity) =>
                                    (keys as AmenityKey[]).includes(amenity.key),
                                  ).map((amenity) => (
                                    <li
                                      key={amenity.key}
                                      className="rounded-full border border-foreground/15 bg-background/40 px-2.5 py-1 text-[11px] text-foreground/85"
                                    >
                                      {amenity.label}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </td>
                          )
                        })}
                      </tr>
                      <tr>
                        <th scope="row" className="px-4 py-3 text-xs font-semibold text-muted">
                          Room type
                        </th>
                        {compareListings.map((listing) => (
                          <td key={listing.id} className="px-4 py-3 text-foreground/90">
                            {LISTING_TYPE_LABELS[listing.type] ?? listing.type} · {listing.gender}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>
          </section>
        </>
      )}
    </div>
  )
}
