import 'server-only'

import type { DashboardNavItem } from '@/components/dashboard/dashboard-nav'
import type { NotificationItem } from '@/components/dashboard/notification-bell'
import type { createClient } from '@/lib/supabase/server'

export const STUDENT_NAV: DashboardNavItem[] = [
  { href: '/student', label: 'Home', icon: 'home', exact: true },
  { href: '/student/saved', label: 'Saved', icon: 'saved' },
  { href: '/student/recently-viewed', label: 'Recently viewed', icon: 'clock' },
  { href: '/student/enquiries', label: 'Enquiries', icon: 'message' },
  { href: '/student/reviews', label: 'My reviews', icon: 'star' },
  { href: '/student/alerts', label: 'Alerts', icon: 'bell' },
  { href: '/student/safety', label: 'Safety', icon: 'safety' },
  { href: '/student/profile', label: 'Profile', icon: 'user' },
]

export const OWNER_NAV: DashboardNavItem[] = [
  { href: '/owner', label: 'Overview', icon: 'home', exact: true },
  { href: '/owner/listings', label: 'My listings', icon: 'list' },
  { href: '/owner/enquiries', label: 'Enquiries', icon: 'message' },
  { href: '/owner/inquiries', label: 'Inquiries', icon: 'inbox' },
  { href: '/owner/reviews', label: 'Reviews', icon: 'star' },
  { href: '/owner/analytics', label: 'Analytics', icon: 'analytics' },
  { href: '/owner/promote', label: 'Promote', icon: 'promote' },
  { href: '/owner/payments', label: 'Payments', icon: 'payments' },
  { href: '/owner/profile', label: 'Profile', icon: 'user' },
]

export const ADMIN_NAV: DashboardNavItem[] = [
  { href: '/admin', label: 'Overview', icon: 'home', exact: true },
  { href: '/admin/listings', label: 'Listings', icon: 'list' },
  { href: '/admin/reports', label: 'Reports', icon: 'flag' },
  { href: '/admin/profile', label: 'Profile', icon: 'user' },
]

export function viewerDisplayName(viewer: { fullName: string; email: string }) {
  return viewer.fullName.trim() || viewer.email.split('@')[0] || 'Roomi member'
}

type ServerSupabase = Awaited<ReturnType<typeof createClient>>

export async function loadDashboardNotifications(
  supabase: ServerSupabase,
  userId: string,
): Promise<{ notifications: NotificationItem[]; error: boolean }> {
  const { data, error } = await supabase
    .from('notifications')
    .select('id, title, body, link, is_read, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(8)

  if (error) {
    console.error('[dashboard] notifications load failed:', error.code)
    return { notifications: [], error: true }
  }

  return { notifications: (data ?? []) as NotificationItem[], error: false }
}

export interface Feedback {
  tone: 'success' | 'error' | 'info'
  message: string
}

type SearchParams = Record<string, string | string[] | undefined>

export function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

/** Maps common ?notice=/?error= codes to readable form messages. */
export function readFeedback(
  params: SearchParams,
  messages: { success?: Record<string, string>; error?: Record<string, string> },
): Feedback | null {
  const success = firstValue(params.notice) ?? firstValue(params.success)
  if (success && messages.success?.[success]) {
    return { tone: 'success', message: messages.success[success] }
  }
  for (const [key, message] of Object.entries(messages.success ?? {})) {
    if (key !== 'notice' && key !== 'success' && firstValue(params[key]) === '1') {
      return { tone: 'success', message }
    }
  }
  const error = firstValue(params.error)
  if (error && messages.error?.[error]) {
    return { tone: 'error', message: messages.error[error] }
  }
  return null
}

/** Safe page number from search params, capped so lists stay server-bounded. */
export function parsePage(value: string | string[] | undefined, totalPages?: number) {
  const raw = Number(firstValue(value) ?? '1')
  const page = Number.isFinite(raw) && raw >= 1 ? Math.floor(raw) : 1
  if (totalPages && totalPages > 0) return Math.min(page, totalPages)
  return Math.min(page, 500)
}

export const DASHBOARD_PAGE_SIZE = 12

export function pageRange(page: number, size = DASHBOARD_PAGE_SIZE) {
  const from = (page - 1) * size
  return { from, to: from + size - 1 }
}

/** ISO timestamp for a number of days before the current request. */
export function isoDaysAgo(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
}
