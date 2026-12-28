import type { Metadata } from 'next'
import type { ReactNode } from 'react'

/**
 * Fallback metadata for the listing detail segment. Valid listings override it
 * from `generateMetadata` in `page.tsx`; invalid or missing ids render the
 * segment `not-found.tsx` with this title and description.
 */
export const metadata: Metadata = {
  title: 'Room not found',
  description: 'This room listing is not available on Roomi or may have been removed.',
}

export default function ListingDetailLayout({ children }: { children: ReactNode }) {
  return children
}
