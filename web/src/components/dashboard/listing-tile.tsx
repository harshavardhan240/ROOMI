import Link from 'next/link'
import type { ReactNode } from 'react'
import { CheckCircle2, ImageOff, MapPin, Star, Users } from 'lucide-react'

import { LISTING_ART_VARIANTS, ListingArt, type ListingArtVariant } from '@/components/listings/listing-art'
import { Pill, type Tone } from '@/components/dashboard/ui'
import { cn } from '@/lib/cn'
import { firstListingPhotoPath } from '@/lib/dashboard-data'
import { formatRent } from '@/lib/format'
import { artVariantForId, listingPhotoUrl } from '@/lib/listings'

export function listingArtVariant(id: string): ListingArtVariant {
  return LISTING_ART_VARIANTS[artVariantForId(id) % LISTING_ART_VARIANTS.length] ?? 'dusk'
}

export function ListingPhoto({
  listing,
  alt,
  className,
  sizesHint,
}: {
  listing: { id: string; title: string; listing_photos?: Array<{ path: string; display_order: number | null; created_at?: string | null }> | null }
  alt?: string
  className?: string
  sizesHint?: string
}) {
  const path = firstListingPhotoPath(listing)
  const url = listingPhotoUrl(path)
  if (url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={alt ?? `Photo of ${listing.title}`}
        loading="lazy"
        sizes={sizesHint}
        className={cn('absolute inset-0 size-full object-cover', className)}
      />
    )
  }
  return (
    <ListingArt
      variant={listingArtVariant(listing.id)}
      className={cn('absolute inset-0 size-full object-cover', className)}
    />
  )
}

export interface ListingBadge {
  label: string
  tone?: Tone
}

export function ListingTile({
  listing,
  href,
  badges = [],
  actions,
  footer,
  featuredLabel,
  priceNote,
  className,
}: {
  listing: {
    id: string
    title: string
    area: string
    type: string
    gender: string
    monthly_rent: number
    deposit: number
    is_available: boolean
    vacant_beds?: number
    is_featured?: boolean
    is_verified?: boolean
    surroundings?: string[] | null
    listing_photos?: Array<{ path: string; display_order: number | null; created_at?: string | null }> | null
  }
  href?: string | null
  badges?: ListingBadge[]
  actions?: ReactNode
  footer?: ReactNode
  featuredLabel?: string | null
  priceNote?: string | null
  className?: string
}) {
  const content = (
    <>
      <div className="relative aspect-[4/3] overflow-hidden rounded-[1.25rem] bg-surface-raised">
        <ListingPhoto listing={listing} className="transition-transform duration-500 group-hover:scale-[1.03]" />
        {listing.is_featured ? (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-accent/45 bg-background/85 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-accent-strong backdrop-blur">
            <Star className="size-3" aria-hidden />
            {featuredLabel ?? 'Featured'}
          </span>
        ) : null}
        {badges.length > 0 ? (
          <div className="absolute bottom-3 left-3 right-3 flex flex-wrap gap-1.5">
            {badges.map((badge) => (
              <Pill key={badge.label} tone={badge.tone ?? 'neutral'} className="bg-background/85 backdrop-blur">
                {badge.label}
              </Pill>
            ))}
          </div>
        ) : null}
      </div>

      <div className="mt-4 min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-accent">
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3" aria-hidden />
            {listing.area}
          </span>
          <span className="text-muted/70">·</span>
          <span className="text-muted">{listing.type}</span>
          <span className="text-muted/70">·</span>
          <span className="text-muted">{listing.gender}</span>
        </div>
        <h3 className="mt-2 line-clamp-2 font-display text-xl font-medium leading-tight tracking-[-0.02em] text-foreground">
          {listing.title}
        </h3>
        <div className="mt-3 flex flex-wrap items-end gap-x-2 gap-y-1">
          <p className="font-display text-2xl font-medium leading-none tracking-[-0.03em] text-foreground">
            {formatRent(listing.monthly_rent)}
          </p>
          <span className="text-xs text-muted">/ month</span>
          <span className="ml-auto text-xs text-muted">Deposit {formatRent(listing.deposit)}</span>
        </div>
        {priceNote ? <p className="mt-1.5 text-xs font-medium text-warning">{priceNote}</p> : null}
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px] text-muted">
          {listing.is_verified ? (
            <span className="inline-flex items-center gap-1 text-success">
              <CheckCircle2 className="size-3.5" aria-hidden />
              Verified
            </span>
          ) : null}
          {typeof listing.vacant_beds === 'number' ? (
            <span className="inline-flex items-center gap-1">
              <Users className="size-3.5" aria-hidden />
              {listing.vacant_beds > 0
                ? `${listing.vacant_beds} of ${listing.vacant_beds}?`.replace(`${listing.vacant_beds} of ${listing.vacant_beds}?`, `${listing.vacant_beds} vacant`)
                : 'Fully occupied'}
            </span>
          ) : !listing.is_available ? (
            <span className="inline-flex items-center gap-1 text-warning">
              <ImageOff className="size-3.5" aria-hidden />
              Unavailable
            </span>
          ) : null}
        </div>
      </div>
    </>
  )

  return (
    <article
      className={cn(
        'flex flex-col rounded-[1.75rem] border border-foreground/10 bg-surface/85 p-4 shadow-[0_22px_60px_-46px_rgba(0,0,0,0.9)]',
        className,
      )}
    >
      {href ? (
        <Link href={href} className="group block min-w-0 rounded-[1.5rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {content}
        </Link>
      ) : (
        <div className="group min-w-0">{content}</div>
      )}
      {actions ? <div className="mt-4 flex flex-wrap items-center gap-2">{actions}</div> : null}
      {footer ? <div className="mt-3 border-t border-foreground/10 pt-3 text-xs text-muted">{footer}</div> : null}
    </article>
  )
}
