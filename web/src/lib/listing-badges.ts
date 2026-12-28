import { LISTING_TYPE_LABELS, type Gender, type ListingType } from '@roomi/shared'

/**
 * Badge logic shared by `ListingCard` and the listing detail gallery overlay.
 * Order and wording are part of the card/detail parity contract (Part 6.3 A1).
 */
export type ListingDetailBadgeKey = 'unavailable' | 'featured' | 'verified' | 'type' | 'gender'

export interface ListingDetailBadge {
  key: ListingDetailBadgeKey
  label: string
}

export function listingDetailBadges(listing: {
  available: boolean
  isFeatured: boolean
  isVerified: boolean
  type: ListingType
  gender: Gender
}): ListingDetailBadge[] {
  const badges: ListingDetailBadge[] = []
  if (!listing.available) badges.push({ key: 'unavailable', label: 'Unavailable' })
  if (listing.isFeatured) badges.push({ key: 'featured', label: 'Featured' })
  if (listing.isVerified) badges.push({ key: 'verified', label: 'Verified' })
  badges.push({ key: 'type', label: LISTING_TYPE_LABELS[listing.type] ?? listing.type })
  badges.push({ key: 'gender', label: listing.gender })
  return badges
}
