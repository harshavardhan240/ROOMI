import { Star } from 'lucide-react'

import { cn } from '@/lib/cn'

/** Read-only star rating with an accessible text label. */
export function Stars({
  rating,
  className,
  label,
}: {
  rating: number
  className?: string
  label?: string
}) {
  const rounded = Math.max(0, Math.min(5, Math.round(rating)))
  return (
    <span
      role="img"
      aria-label={label ?? `${rating} out of 5 stars`}
      className={cn('inline-flex items-center gap-0.5', className)}
    >
      {Array.from({ length: 5 }).map((_, index) => (
        <Star
          key={index}
          aria-hidden
          className={cn(
            'size-3.5',
            index < rounded ? 'fill-accent text-accent' : 'text-foreground/20',
          )}
        />
      ))}
    </span>
  )
}
