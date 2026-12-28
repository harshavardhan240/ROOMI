import Link from 'next/link'
import { MapPin, Star, Users } from 'lucide-react'
import type { Role } from '@roomi/shared/constants'

import { LISTING_ART_VARIANTS, ListingArt } from '@/components/listings/listing-art'
import { ListingBadges } from '@/components/listings/listing-badges'
import { ListingSaveButton } from '@/components/listings/listing-save-button'
import { cn } from '@/lib/cn'
import { formatRent } from '@/lib/format'
import { listingDetailBadges } from '@/lib/listing-badges'
import { artVariantForId, listingPhotoUrl } from '@/lib/listings'
import { AMENITY_LABELS, type BrowseListing } from '@/lib/listings-filters'

/**
 * Browse/home listing card. Renders real photos when present and falls back
 * to deterministic listing artwork. Used from both Server and Client
 * Components; the save heart is its only client island.
 */
export function ListingCard({
  listing,
  href,
  saved = false,
  viewerRole = null,
  returnTo = '/listings',
  priority = false,
  className,
}: {
  listing: BrowseListing
  href?: string
  saved?: boolean
  viewerRole?: Role | null
  returnTo?: string
  priority?: boolean
  className?: string
}) {
  const available = listing.isAvailable && listing.vacantBeds > 0
  const distanceKm =
    listing.distanceKm !== null && Number.isFinite(listing.distanceKm) ? listing.distanceKm : null
  const ratingLabel =
    listing.rating !== null && listing.reviewCount > 0 ? listing.rating.toFixed(1) : null
  const photoUrl = listingPhotoUrl(listing.photoPath)
  const artVariant =
    LISTING_ART_VARIANTS[artVariantForId(listing.id) % LISTING_ART_VARIANTS.length] ?? 'dusk'
  const topAmenities = listing.amenities.slice(0, 3)
  const extraAmenities = listing.amenities.length - topAmenities.length
  const badges = listingDetailBadges({
    available,
    isFeatured: listing.isFeatured,
    isVerified: listing.isVerified,
    type: listing.type,
    gender: listing.gender,
  })
  const target = href ?? `/listings/${listing.id}`

  return (
    <article
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-[1.6rem] border bg-surface/90 shadow-[0_24px_65px_-48px_rgba(0,0,0,0.95)] transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:shadow-[0_32px_75px_-44px_rgba(0,0,0,0.95)] focus-within:border-accent/40',
        listing.isFeatured ? 'border-accent/30' : 'border-foreground/10 hover:border-foreground/25',
        !available && 'border-foreground/10',
        className,
      )}
    >
      <ListingSaveButton
        listingId={listing.id}
        title={listing.title}
        initialSaved={saved}
        viewerRole={viewerRole}
        returnTo={returnTo}
        className="absolute right-3 top-3 z-10"
      />

      <Link
        href={target}
        className="flex h-full min-w-0 flex-col rounded-[1.6rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
      >
        <div className="relative aspect-[4/3] overflow-hidden border-b border-foreground/10 bg-surface-raised">
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photoUrl}
              alt={`Photo of ${listing.title}`}
              loading={priority ? 'eager' : 'lazy'}
              decoding="async"
              className={cn(
                'absolute inset-0 size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]',
                !available && 'opacity-70 grayscale-[45%]',
              )}
            />
          ) : (
            <ListingArt
              variant={artVariant}
              className={cn(
                'absolute inset-0 size-full transition-transform duration-700 ease-out group-hover:scale-[1.04]',
                !available && 'opacity-70 grayscale-[45%]',
              )}
            />
          )}

          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#17100d]/75 via-transparent to-[#17100d]/35"
          />

          <ListingBadges
            badges={badges}
            className="absolute left-3 top-3 max-w-[calc(100%-4.5rem)]"
          />

          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full border border-foreground/20 bg-[#17100d]/85 px-2.5 py-1 text-[11px] font-semibold text-foreground backdrop-blur">
            {ratingLabel !== null ? (
              <>
                <Star className="size-3 fill-accent text-accent" aria-hidden />
                {ratingLabel}
                <span className="font-normal text-muted">
                  ({listing.reviewCount} {listing.reviewCount === 1 ? 'review' : 'reviews'})
                </span>
              </>
            ) : (
              'New'
            )}
          </span>
        </div>

        <div className="flex flex-1 flex-col p-4 sm:p-[18px]">
          <h3 className="line-clamp-2 font-display text-[21px] font-medium leading-[1.15] tracking-[-0.025em] text-foreground">
            {listing.title}
          </h3>

          <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted">
            <MapPin className="size-3.5 shrink-0 text-accent" aria-hidden />
            <span>{listing.area}</span>
            {distanceKm !== null ? (
              <>
                <span aria-hidden className="text-muted/60">
                  ·
                </span>
                <span>{distanceKm.toFixed(1)} km from campus</span>
              </>
            ) : null}
          </p>

          {topAmenities.length > 0 ? (
            <ul className="mt-3 flex flex-wrap items-center gap-1.5" aria-label="Top amenities">
              {topAmenities.map((amenity) => (
                <li
                  key={amenity}
                  className="rounded-full border border-foreground/10 bg-foreground/[0.04] px-2.5 py-1 text-[10.5px] text-muted"
                >
                  {AMENITY_LABELS[amenity]}
                </li>
              ))}
              {extraAmenities > 0 ? (
                <li className="px-1 text-[10.5px] font-medium text-muted">+{extraAmenities}</li>
              ) : null}
            </ul>
          ) : null}

          <div className="mt-auto flex items-end justify-between gap-3 border-t border-foreground/10 pt-3.5">
            <p className="font-display text-[22px] font-medium leading-none tracking-[-0.025em] text-foreground">
              {formatRent(listing.monthlyRent)}
              <span className="ml-1 font-sans text-[11px] font-normal tracking-normal text-muted">
                / month
              </span>
            </p>
            {available ? (
              <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                <Users className="size-3.5 text-accent" aria-hidden />
                {listing.vacantBeds} {listing.vacantBeds === 1 ? 'bed' : 'beds'} open
              </span>
            ) : (
              <span className="text-[11px] font-medium text-warning">Currently unavailable</span>
            )}
          </div>
        </div>
      </Link>
    </article>
  )
}
