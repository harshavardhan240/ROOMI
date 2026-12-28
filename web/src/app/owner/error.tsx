'use client'

import { DashboardError } from '@/components/dashboard/dashboard-error'

export default function OwnerError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return <DashboardError error={error} reset={reset} homeHref="/owner" />
}
