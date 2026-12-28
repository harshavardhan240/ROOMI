'use client'

import { useRef, useState, type KeyboardEvent, type TouchEvent } from 'react'
import { ChevronLeft, ChevronRight, Star } from 'lucide-react'

import { ListingArt, type ListingArtVariant } from '@/components/listings/listing-art'
import { ListingBadges } from '@/components/listings/listing-badges'
import type { ListingDetailBadge } from '@/lib/listing-badges'
import type { ListingDetailPhoto } from '@/lib/listing-detail'
import { cn } from '@/lib/cn'

function RatingChip({
  ratingLabel,
  reviewCount,
}: {
  ratingLabel: string | null
  reviewCount: number
}) {
  return (
    <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full border border-foreground/20 bg-[#17100d]/85 px-2.5 py-1 text-[11px] font-semibold text-foreground backdrop-blur">
      {ratingLabel !== null ? (
        <>
          <Star className="size-3 fill-accent text-accent" aria-hidden />
          {ratingLabel}
          <span className="font-normal text-muted">
            ({reviewCount} {reviewCount === 1 ? 'review' : 'reviews'})
          </span>
        </>
      ) : (
        'New'
      )}
    </span>
  )
}

/**
 * Listing photo gallery (Part 6.3 A2). Falls back to deterministic room
 * artwork when a listing has no uploaded photos. Keyboard arrows/Home/End move
 * between photos when focus is inside the gallery, thumbnails manage focus,
 * and the stage keeps a fixed 4:3 aspect ratio so switching photos never
 * shifts layout.
 */
export function ListingGallery({
  title,
  photos,
  artVariant,
  badges,
  ratingLabel,
  reviewCount,
}: {
  title: string
  photos: ListingDetailPhoto[]
  artVariant: ListingArtVariant
  badges: ListingDetailBadge[]
  ratingLabel: string | null
  reviewCount: number
}) {
  const count = photos.length
  const [index, setIndex] = useState(0)
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([])
  const touchStartX = useRef<number | null>(null)
  const safeIndex = count > 0 ? Math.min(index, count - 1) : 0
  const current = count > 0 ? photos[safeIndex] : null

  function goTo(next: number) {
    if (count < 2) return
    setIndex(((next % count) + count) % count)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (count < 2) return
    let next: number | null = null
    if (event.key === 'ArrowLeft') next = safeIndex - 1
    else if (event.key === 'ArrowRight') next = safeIndex + 1
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = count - 1
    if (next === null) return

    event.preventDefault()
    const target = ((next % count) + count) % count
    setIndex(target)
    const active = document.activeElement
    if (thumbRefs.current.some((button) => button === active)) {
      thumbRefs.current[target]?.focus()
    }
  }

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    if (count < 2) return
    touchStartX.current = event.touches[0]?.clientX ?? null
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    if (count < 2 || touchStartX.current === null) return
    const endX = event.changedTouches[0]?.clientX
    const startX = touchStartX.current
    touchStartX.current = null
    if (endX === undefined) return
    const delta = endX - startX
    if (Math.abs(delta) < 40) return
    goTo(delta < 0 ? safeIndex + 1 : safeIndex - 1)
  }

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label={`Photos of ${title}`}
      onKeyDown={handleKeyDown}
    >
      <div
        className="relative aspect-[4/3] touch-pan-y overflow-hidden rounded-[2rem] border border-foreground/10 bg-surface-raised"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {current ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={current.path}
            src={current.url}
            alt={`${title} — photo ${safeIndex + 1} of ${count}`}
            loading="eager"
            fetchPriority={safeIndex === 0 ? 'high' : 'auto'}
            decoding="async"
            className="absolute inset-0 size-full object-cover"
          />
        ) : (
          <div role="img" aria-label={`Illustration of ${title}`} className="absolute inset-0">
            <ListingArt variant={artVariant} className="absolute inset-0 size-full object-cover" />
          </div>
        )}

        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#17100d]/55 via-transparent to-[#17100d]/25"
        />

        <ListingBadges
          badges={badges}
          className="absolute left-3 top-3 max-w-[calc(100%-4.5rem)]"
        />

        <RatingChip ratingLabel={ratingLabel} reviewCount={reviewCount} />

        {count > 1 ? (
          <>
            <button
              type="button"
              onClick={() => goTo(safeIndex - 1)}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-foreground/20 bg-[#17100d]/80 text-foreground backdrop-blur transition hover:border-accent/60 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => goTo(safeIndex + 1)}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full border border-foreground/20 bg-[#17100d]/80 text-foreground backdrop-blur transition hover:border-accent/60 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <ChevronRight className="size-5" aria-hidden />
            </button>
            <span
              aria-hidden
              className="absolute bottom-3 right-3 rounded-full border border-foreground/20 bg-[#17100d]/85 px-2.5 py-1 text-[11px] font-medium text-foreground backdrop-blur"
            >
              {safeIndex + 1} / {count}
            </span>
            <p aria-live="polite" className="sr-only">
              Photo {safeIndex + 1} of {count}
            </p>
          </>
        ) : null}
      </div>

      {count > 1 ? (
        <ul
          className="mt-3 grid grid-cols-4 gap-2.5 sm:grid-cols-5"
          aria-label="Photo thumbnails"
        >
          {photos.map((photo, photoIndex) => {
            const active = photoIndex === safeIndex
            return (
              <li key={photo.path}>
                <button
                  type="button"
                  ref={(node) => {
                    thumbRefs.current[photoIndex] = node
                  }}
                  onClick={() => setIndex(photoIndex)}
                  aria-label={`Show photo ${photoIndex + 1} of ${count}`}
                  aria-current={active ? 'true' : undefined}
                  className={cn(
                    'relative block aspect-[4/3] w-full overflow-hidden rounded-xl border bg-surface-raised transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                    active
                      ? 'border-accent ring-2 ring-accent/70'
                      : 'border-foreground/10 opacity-80 hover:border-foreground/30 hover:opacity-100',
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.url}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 size-full object-cover"
                  />
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
