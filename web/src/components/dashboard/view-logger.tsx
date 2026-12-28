'use client'

import { useEffect, useRef } from 'react'

import { logListingViewAction } from '@/actions/student'

/** Records a recently-viewed entry for signed-in students. */
export function ViewLogger({ listingId }: { listingId: string }) {
  const loggedRef = useRef(false)

  useEffect(() => {
    if (loggedRef.current) return
    loggedRef.current = true
    void logListingViewAction(listingId).catch(() => undefined)
  }, [listingId])

  return null
}
