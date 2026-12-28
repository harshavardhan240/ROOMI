import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  ExternalLink,
  EyeOff,
  Star,
} from 'lucide-react'
import type { ListingStatus } from '@roomi/shared'

import {
  markListingFilledAction,
  updateVacantBedsAction,
} from '@/actions/listings'
import { FeedbackMessage } from '@/components/dashboard/feedback'
import { ConfirmSubmitButton, SubmitButton } from '@/components/dashboard/form-controls'
import {
  DashboardPageHeader,
  Panel,
  Pill,
  SectionError,
  type Tone,
} from '@/components/dashboard/ui'
import { ListingForm } from '@/components/owner/listing-form'
import { FormMessage } from '@/components/ui/form-message'
import { inputClass, labelClass } from '@/components/ui/form-field'
import { requireRole } from '@/lib/auth/session'
import { firstValue, readFeedback } from '@/lib/dashboard'
import { formatDate } from '@/lib/format'
import {
  listingRecordToFormValues,
  type ListingRecordForForm,
} from '@/lib/listing-form'

export const metadata: Metadata = {
  title: 'Edit listing',
  description: 'Edit your Roomi listing, track vacancy and resubmit after changes.',
}

const STATUS_META: Record<ListingStatus, { label: string; tone: Tone }> = {
  draft: { label: 'Draft', tone: 'neutral' },
  pending: { label: 'In review', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  rejected: { label: 'Rejected', tone: 'danger' },
  hidden: { label: 'Hidden', tone: 'neutral' },
}

interface EditableListingRecord extends ListingRecordForForm {
  id: string
  status: ListingStatus
  rejection_reason: string | null
  is_available: boolean
  vacant_beds: number
  total_beds: number
  is_featured: boolean
  featured_until: string | null
  filled_via_platform: boolean
  updated_at: string
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function EditOwnerListingPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const { id } = await params
  if (!UUID_PATTERN.test(id)) notFound()

  const query = await searchParams
  const { supabase, user } = await requireRole('owner', `/owner/listings/${id}`)

  const feedback = readFeedback(query, {
    success: {
      vacancy: 'Vacancy count updated.',
      filled: 'Listing marked as filled and hidden from student search.',
    },
    error: {
      invalid: 'That vacancy update was not valid. Check the number and try again.',
      'invalid-capacity': 'Vacant beds cannot be more than the total beds on the listing.',
      update: 'We could not update the vacancy right now. Please try again.',
      'not-found': 'That listing could not be found for your account.',
    },
  })

  const { data: listingData, error: listingError } = await supabase
    .from('listings')
    .select(
      'id, status, rejection_reason, is_available, vacant_beds, total_beds, college_id, title, description, type, gender, address, area, maps_link, latitude, longitude, monthly_rent, deposit, occupancy, wifi, food, ac, laundry, parking, hot_water, cctv, power_backup, house_rules, surroundings, is_featured, featured_until, filled_via_platform, updated_at, listing_photos(path, display_order, created_at)',
    )
    .eq('id', id)
    .eq('owner_id', user.id)
    .maybeSingle<EditableListingRecord>()

  if (listingError) {
    console.error('[owner/listing] load failed:', listingError.code)
    return (
      <div className="space-y-8">
        <DashboardPageHeader
          kicker="My listings"
          title="Edit listing"
          actions={
            <Link
              href="/owner/listings"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/25 px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
            >
              <ArrowLeft className="size-4" aria-hidden />
              Back to my listings
            </Link>
          }
        />
        <SectionError>
          We could not open this listing right now. Refresh the page to try again.
        </SectionError>
      </div>
    )
  }

  if (!listingData) notFound()
  const listing = listingData

  const { data: collegeData } = await supabase
    .from('colleges')
    .select('id, name, city')
    .eq('is_active', true)
    .order('name', { ascending: true })
  const colleges = (collegeData ?? []) as Array<{ id: string; name: string; city: string }>

  const meta = STATUS_META[listing.status] ?? STATUS_META.draft
  const returnTo = `/owner/listings/${listing.id}`
  const updated = firstValue(query.updated) === '1'
  const duplicated = firstValue(query.duplicated) === '1'

  return (
    <div className="space-y-8">
      <DashboardPageHeader
        kicker="My listings · Edit"
        title={listing.title}
        description={`Updated ${formatDate(listing.updated_at)} · ${listing.area}`}
        actions={
          <>
            <Link
              href="/owner/listings"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/25 px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
            >
              <ArrowLeft className="size-4" aria-hidden />
              My listings
            </Link>
            {listing.status === 'approved' ? (
              <Link
                href={`/listings/${listing.id}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/25 px-4 py-2 text-xs font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
              >
                <ExternalLink className="size-4" aria-hidden />
                View public page
              </Link>
            ) : null}
          </>
        }
      />

      {updated ? (
        <FormMessage tone="success">
          Listing saved. The updated details are now in your workspace.
        </FormMessage>
      ) : null}
      {duplicated ? (
        <FormMessage tone="success">
          Copy created as a draft. Update the details and submit it for review when ready.
        </FormMessage>
      ) : null}

      <FeedbackMessage feedback={feedback} />

      <Panel>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone={meta.tone}>{meta.label}</Pill>
              {listing.is_available && listing.vacant_beds > 0 ? (
                <Pill tone="success">
                  <CheckCircle2 className="size-3" aria-hidden />
                  Available
                </Pill>
              ) : (
                <Pill tone="warning">Unavailable</Pill>
              )}
              {listing.is_featured ? (
                <Pill tone="accent">
                  <Star className="size-3" aria-hidden />
                  Featured
                  {listing.featured_until ? ` until ${formatDate(listing.featured_until)}` : ''}
                </Pill>
              ) : null}
            </div>
            <h2 className="mt-3 font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
              Vacancy tracking
            </h2>
            <p className="mt-1.5 max-w-xl text-sm leading-6 text-muted">
              {listing.vacant_beds} of {listing.total_beds} bed
              {listing.total_beds === 1 ? '' : 's'} vacant right now. Keep this updated so
              students only enquire about rooms that are actually open.
            </p>
          </div>
        </div>

        {listing.status === 'hidden' ? (
          <div className="mt-5">
            <FormMessage tone="info">
              Roomi hid this listing, so it cannot be edited or reopened from here. Contact Roomi
              support from your profile if you think this was a mistake.
            </FormMessage>
          </div>
        ) : (
          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <form
              action={updateVacantBedsAction}
              className="rounded-2xl border border-foreground/10 bg-background/40 p-4"
            >
              <input type="hidden" name="listingId" value={listing.id} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <p className={labelClass}>Vacant beds</p>
              <p className="mt-1 text-xs text-muted">
                Total capacity is {listing.total_beds} bed{listing.total_beds === 1 ? '' : 's'}. Set
                to 0 to mark the room unavailable.
              </p>
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <div className="w-28">
                  <label htmlFor="vacant-beds-input" className="sr-only">
                    Vacant beds
                  </label>
                  <input
                    id="vacant-beds-input"
                    name="vacantBeds"
                    type="number"
                    inputMode="numeric"
                    required
                    min={0}
                    max={listing.total_beds}
                    defaultValue={listing.vacant_beds}
                    className={inputClass}
                  />
                </div>
                <SubmitButton variant="secondary" pendingLabel="Saving…">
                  Update vacancy
                </SubmitButton>
              </div>
            </form>

            <form
              action={markListingFilledAction}
              className="rounded-2xl border border-foreground/10 bg-background/40 p-4"
            >
              <input type="hidden" name="listingId" value={listing.id} />
              <input type="hidden" name="returnTo" value={returnTo} />
              <fieldset>
                <legend className={labelClass}>Mark as filled</legend>
                <p className="mt-1 text-xs text-muted">
                  Marks all beds as filled and takes the listing out of student search. Did this
                  student find you through Roomi?
                </p>
                <div className="mt-3 space-y-2">
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-foreground/10 bg-background/40 px-3 text-sm text-foreground/90">
                    <input
                      type="radio"
                      name="foundThrough"
                      value="true"
                      defaultChecked={listing.filled_via_platform}
                      className="size-4 accent-[var(--accent)]"
                    />
                    Yes — found through the platform
                  </label>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-foreground/10 bg-background/40 px-3 text-sm text-foreground/90">
                    <input
                      type="radio"
                      name="foundThrough"
                      value="false"
                      required
                      defaultChecked={!listing.filled_via_platform}
                      className="size-4 accent-[var(--accent)]"
                    />
                    No — found elsewhere
                  </label>
                </div>
              </fieldset>
              <div className="mt-3">
                <ConfirmSubmitButton
                  variant="secondary"
                  confirmMessage="Mark this listing as filled? All beds become occupied and the listing is hidden from student search until you reopen vacancy."
                >
                  <CheckCircle2 className="size-3.5" aria-hidden />
                  Mark listing filled
                </ConfirmSubmitButton>
              </div>
            </form>
          </div>
        )}
      </Panel>

      {listing.status === 'rejected' ? (
        <div className="rounded-2xl border border-danger/30 bg-danger/[0.08] px-4 py-4">
          <p className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-danger">
            <AlertTriangle className="size-3.5" aria-hidden />
            Changes requested by Roomi
          </p>
          <p className="mt-2 text-sm leading-6 text-foreground/90">
            {listing.rejection_reason ||
              'Update the listing details below and submit it for review again.'}
          </p>
          <p className="mt-1.5 text-xs leading-6 text-muted">
            Fix the details in the form below, then choose “Submit for review” on the final step.
          </p>
        </div>
      ) : listing.status === 'pending' ? (
        <p className="flex items-start gap-2 rounded-2xl border border-warning/30 bg-warning/[0.07] px-4 py-3 text-sm leading-6 text-foreground/85">
          <Clock className="mt-1 size-4 shrink-0 text-warning" aria-hidden />
          This listing is waiting for Roomi review. You can keep editing it; saving changes keeps
          it in review until Roomi approves it.
        </p>
      ) : listing.status === 'approved' ? (
        <FormMessage tone="info">
          Editing this approved listing sends it back to Roomi for re-approval. It will not be
          visible to students until it is approved again.
        </FormMessage>
      ) : null}

      {listing.status === 'hidden' ? (
        <p className="flex items-start gap-2 rounded-2xl border border-foreground/10 bg-background/40 px-4 py-3 text-sm leading-6 text-muted">
          <EyeOff className="mt-1 size-4 shrink-0" aria-hidden />
          Hidden listings are read-only. Your other details are kept safe and shown above.
        </p>
      ) : colleges.length === 0 ? (
        <SectionError>
          No active colleges are available right now, so this listing cannot be saved. Please try
          again later.
        </SectionError>
      ) : (
        <ListingForm
          key={`${listing.id}-${listing.updated_at}`}
          ownerId={user.id}
          listingId={listing.id}
          initialValues={listingRecordToFormValues(listing)}
          colleges={colleges}
        />
      )}
    </div>
  )
}
