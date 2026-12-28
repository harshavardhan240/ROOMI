import type { ListingStatus } from '@roomi/shared'

import { publicEnv } from '@/lib/env'

export type ListingStatusTone = 'neutral' | 'warning' | 'success' | 'danger'

export interface ListingStatusMeta {
  label: string
  tone: ListingStatusTone
  description: string
}

export const LISTING_STATUS_META: Record<ListingStatus, ListingStatusMeta> = {
  draft: {
    label: 'Draft',
    tone: 'neutral',
    description: 'Only you can see this while it is a draft. Submit it when it is ready.',
  },
  pending: {
    label: 'In review',
    tone: 'warning',
    description:
      'Roomi is checking this listing. You will see the result here once it is reviewed.',
  },
  approved: {
    label: 'Live',
    tone: 'success',
    description: 'Students can find and save this listing on Roomi.',
  },
  rejected: {
    label: 'Not approved',
    tone: 'danger',
    description: 'Make the changes below, then submit the listing for review again.',
  },
  hidden: {
    label: 'Hidden',
    tone: 'neutral',
    description: 'Roomi hid this listing from public pages. Contact support if this is unexpected.',
  },
}

export function listingStatusMeta(status: string): ListingStatusMeta {
  return LISTING_STATUS_META[status as ListingStatus] ?? LISTING_STATUS_META.draft
}

export const STATUS_TONE_CLASSES: Record<ListingStatusTone, string> = {
  neutral: 'border-foreground/15 bg-background/50 text-muted',
  warning: 'border-warning/35 bg-warning/10 text-warning',
  success: 'border-success/35 bg-success/10 text-success',
  danger: 'border-danger/35 bg-danger/10 text-danger',
}

/**
 * Supabase Storage public URL for an object in the public `listing-photos`
 * bucket. Object paths are `<owner-id>/<file>`; each segment is encoded so
 * arbitrary uploaded names stay safe in HTML and CSS.
 */
export function listingPhotoUrl(path: string | null | undefined): string | null {
  if (!path) return null
  if (/^https?:\/\//i.test(path)) return path
  const base = publicEnv.supabaseUrl.replace(/\/$/, '')
  if (!base) return null
  const encoded = path.split('/').map(encodeURIComponent).join('/')
  return `${base}/storage/v1/object/public/listing-photos/${encoded}`
}

/** Stable fallback artwork variant derived from a listing id. */
export function artVariantForId(id: string): number {
  let total = 0
  for (let index = 0; index < id.length; index += 1) {
    total = (total + id.charCodeAt(index) * (index + 1)) % 997
  }
  return total
}
