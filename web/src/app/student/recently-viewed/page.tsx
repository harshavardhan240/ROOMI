import type { Metadata } from 'next'
import Link from 'next/link'
import { Clock, Search, Trash2 } from 'lucide-react'

import { clearRecentlyViewedAction } from '@/actions/student'
import { FeedbackMessage } from '@/components/dashboard/feedback'
import { ConfirmSubmitButton } from '@/components/dashboard/form-controls'
import { ListingTile } from '@/components/dashboard/listing-tile'
import {
  ActionLink,
  DashboardPageHeader,
  EmptyState,
  Panel,
  SectionError,
} from '@/components/dashboard/ui'
import { requireRole } from '@/lib/auth/session'
import { readFeedback } from '@/lib/dashboard'
import { PUBLIC_LISTING_COLUMNS, type PublicListingRow } from '@/lib/dashboard-data'
import { formatDate } from '@/lib/format'

export const metadata: Metadata = {
  title: 'Recently viewed',
  description: 'The last 20 rooms you opened on Roomi, ready to revisit or clear.',
}

type EmbeddedListing = PublicListingRow | PublicListingRow[] | null

export default async function RecentlyViewedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const { supabase, user } = await requireRole('student', '/student/recently-viewed')
  const feedback = readFeedback(params, {
    success: { cleared: 'Your recently viewed history has been cleared.' },
    error: { clear: 'We could not clear your history right now. Please try again.' },
  })

  const { data, error } = await supabase
    .from('listing_events')
    .select(`created_at, listings(${PUBLIC_LISTING_COLUMNS})`)
    .eq('user_id', user.id)
    .eq('event_type', 'view')
    .order('created_at', { ascending: false })
    .limit(80)

  const viewed: Array<{ listing: PublicListingRow; viewedAt: string }> = []
  const seen = new Set<string>()
  for (const row of (data ?? []) as Array<{ created_at: string; listings: EmbeddedListing }>) {
    const listing = Array.isArray(row.listings) ? row.listings[0] : row.listings
    if (!listing || seen.has(listing.id)) continue
    seen.add(listing.id)
    viewed.push({ listing, viewedAt: row.created_at })
    if (viewed.length >= 20) break
  }

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="Recently viewed"
        title={
          <>
            Rooms you opened, <em className="italic text-accent">in order.</em>
          </>
        }
        description="Your last 20 viewed rooms stay here so you can go back to the ones you liked. Only you can see this list."
        actions={
          <>
            <ActionLink href="/student" variant="secondary">
              <Search className="size-4" aria-hidden />
              Back to home
            </ActionLink>
            {viewed.length > 0 ? (
              <form action={clearRecentlyViewedAction}>
                <ConfirmSubmitButton
                  variant="ghost"
                  confirmMessage="Clear your recently viewed history? This cannot be undone."
                >
                  <Trash2 className="size-3.5" aria-hidden />
                  Clear history
                </ConfirmSubmitButton>
              </form>
            ) : null}
          </>
        }
      />

      <FeedbackMessage feedback={feedback} />

      {error ? (
        <SectionError>
          We could not load your recently viewed rooms right now. Refresh the page to try again.
        </SectionError>
      ) : viewed.length === 0 ? (
        <EmptyState
          icon={<Clock className="size-5" aria-hidden />}
          title="Nothing viewed yet"
          description="Open any room to add it here. Your last 20 rooms will be kept so you can revisit them later."
          action={
            <ActionLink href="/student">
              <Search className="size-4" aria-hidden />
              Find rooms
            </ActionLink>
          }
        />
      ) : (
        <Panel>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted">
              Showing {viewed.length === 1 ? 'the last room' : `the last ${viewed.length} rooms`} you
              opened. Opening a room again moves it back to the top.
            </p>
            <Link
              href="/student/saved"
              className="text-xs font-semibold text-muted underline underline-offset-4 hover:text-foreground"
            >
              Go to saved rooms
            </Link>
          </div>
          <ul className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {viewed.map(({ listing, viewedAt }) => (
              <li key={listing.id} className="min-w-0">
                <ListingTile
                  listing={listing}
                  href={`/listings/${listing.id}`}
                  badges={
                    listing.is_available && listing.vacant_beds > 0
                      ? []
                      : [{ label: 'Unavailable', tone: 'warning' }]
                  }
                  footer={
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="size-3.5" aria-hidden />
                      Viewed {formatDate(viewedAt)}
                    </span>
                  }
                />
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  )
}
