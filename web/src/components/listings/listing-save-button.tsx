'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { Heart, Loader2 } from 'lucide-react'
import type { Role } from '@roomi/shared/constants'

import { toggleSavedListingAction } from '@/actions/student'
import { cn } from '@/lib/cn'

const BASE_CLASS =
  'inline-flex size-11 items-center justify-center rounded-full border border-foreground/20 bg-[#17100d]/80 text-foreground shadow-[0_10px_30px_-12px_rgba(0,0,0,0.85)] backdrop-blur transition hover:border-accent/60 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-55'

/**
 * Card heart. Anonymous visitors get a login link, students toggle through the
 * typed server action without a page reload, and other roles see a disabled
 * control explaining that saving is student-only.
 */
export function ListingSaveButton({
  listingId,
  title,
  initialSaved = false,
  viewerRole = null,
  returnTo = '/listings',
  className,
}: {
  listingId: string
  title: string
  initialSaved?: boolean
  viewerRole?: Role | null
  returnTo?: string
  className?: string
}) {
  const [saved, setSaved] = useState(initialSaved)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  if (!viewerRole) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(returnTo)}`}
        aria-label={`Log in to save ${title}`}
        title="Log in to save this room"
        className={cn(BASE_CLASS, className)}
      >
        <Heart className="size-[18px]" aria-hidden />
      </Link>
    )
  }

  if (viewerRole !== 'student') {
    return (
      <span className={cn('relative inline-flex', className)}>
        <button
          type="button"
          disabled
          aria-label="Only student accounts can save rooms"
          title="Only student accounts can save rooms"
          className={BASE_CLASS}
        >
          <Heart className="size-[18px]" aria-hidden />
        </button>
      </span>
    )
  }

  function handleToggle() {
    if (pending) return
    const next = !saved
    setError(null)
    setSaved(next)
    startTransition(async () => {
      try {
        const result = await toggleSavedListingAction(listingId, next)
        if (!result.ok) {
          setSaved(!next)
          setError(result.message ?? 'Could not update your saved rooms. Please try again.')
        }
      } catch {
        setSaved(!next)
        setError('Could not update your saved rooms. Please try again.')
      }
    })
  }

  return (
    <span className={cn('relative inline-flex', className)}>
      <button
        type="button"
        onClick={handleToggle}
        disabled={pending}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${title} from saved rooms` : `Save ${title}`}
        title={saved ? 'Remove from saved' : 'Save this room'}
        className={cn(BASE_CLASS, saved && 'border-accent/60 text-accent')}
      >
        {pending ? (
          <Loader2 className="size-[18px] animate-spin" aria-hidden />
        ) : (
          <Heart
            className={cn('size-[18px] transition-transform', saved && 'scale-110 fill-accent')}
            aria-hidden
          />
        )}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {pending ? 'Updating saved rooms…' : saved ? 'Saved to your rooms' : ''}
      </span>
      {error ? (
        <span
          role="alert"
          className="absolute right-0 top-full z-20 mt-1.5 w-max max-w-[13rem] rounded-xl border border-danger/40 bg-background/95 px-2.5 py-1.5 text-[11px] leading-4 text-danger shadow-lg"
        >
          {error}
        </span>
      ) : null}
    </span>
  )
}
