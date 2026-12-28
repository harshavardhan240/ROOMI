import { BadgeCheck, CircleSlash2, Sparkles } from 'lucide-react'

import { cn } from '@/lib/cn'
import type { ListingDetailBadge } from '@/lib/listing-badges'

const PILL_BASE =
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] backdrop-blur'
const PILL_SURFACE = 'bg-[#17100d]/85'

/**
 * Presentational badge pills used on browse cards and the listing detail
 * gallery. Styling matches `ListingCard` exactly so both views stay in sync.
 */
export function ListingBadges({
  badges,
  className,
}: {
  badges: ListingDetailBadge[]
  className?: string
}) {
  return (
    <div className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {badges.map((badge) => {
        if (badge.key === 'unavailable') {
          return (
            <span
              key={badge.key}
              className={cn(PILL_BASE, PILL_SURFACE, 'border-danger/40 text-danger')}
            >
              <CircleSlash2 className="size-3" aria-hidden />
              {badge.label}
            </span>
          )
        }
        if (badge.key === 'featured') {
          return (
            <span
              key={badge.key}
              className={cn(PILL_BASE, PILL_SURFACE, 'border-accent/45 text-accent')}
            >
              <Sparkles className="size-3" aria-hidden />
              {badge.label}
            </span>
          )
        }
        if (badge.key === 'verified') {
          return (
            <span
              key={badge.key}
              className={cn(PILL_BASE, PILL_SURFACE, 'border-success/40 text-success')}
            >
              <BadgeCheck className="size-3" aria-hidden />
              {badge.label}
            </span>
          )
        }
        return (
          <span
            key={badge.key}
            className={cn(PILL_BASE, PILL_SURFACE, 'border-foreground/20 text-foreground/90')}
          >
            {badge.label}
          </span>
        )
      })}
    </div>
  )
}
