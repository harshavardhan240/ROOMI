import { cn } from '@/lib/cn'

export function BrandMark({
  className,
  iconClassName,
}: {
  className?: string
  iconClassName?: string
}) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <svg
        viewBox="0 0 32 32"
        className={cn('size-6 text-accent', iconClassName)}
        fill="none"
        aria-hidden
      >
        <path
          d="M6 27V14a10 10 0 0 1 20 0v13"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <circle cx="16" cy="21" r="2.4" fill="currentColor" />
      </svg>
      <span className="font-display text-[1.55rem] font-medium leading-none tracking-[-0.03em] text-foreground">
        roomi
      </span>
    </span>
  )
}
