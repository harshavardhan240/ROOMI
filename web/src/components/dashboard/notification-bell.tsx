import Link from 'next/link'
import { Bell, CheckCheck } from 'lucide-react'

import { markAllNotificationsReadAction } from '@/actions/notifications'
import { formatDate } from '@/lib/format'

export interface NotificationItem {
  id: string
  title: string
  body: string
  link: string | null
  is_read: boolean
  created_at: string
}

export function NotificationBell({
  notifications,
  error,
}: {
  notifications: NotificationItem[]
  error?: boolean
}) {
  const unread = notifications.filter((item) => !item.is_read).length

  return (
    <details className="group relative">
      <summary
        aria-label={
          unread > 0 ? `Notifications, ${unread} unread` : 'Notifications, none unread'
        }
        className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full border border-foreground/15 bg-surface/70 px-3.5 py-2 text-xs font-semibold text-foreground/90 transition-colors hover:border-foreground/30 [&::-webkit-details-marker]:hidden"
      >
        <span className="relative inline-flex">
          <Bell className="size-4 text-muted" aria-hidden />
          {unread > 0 ? (
            <span
              aria-hidden
              className="absolute -right-1.5 -top-1.5 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[9px] font-bold leading-4 text-accent-foreground"
            >
              {unread > 9 ? '9+' : unread}
            </span>
          ) : null}
        </span>
        <span className="hidden sm:inline">Alerts</span>
      </summary>

      <div className="absolute right-0 top-full z-50 mt-3 w-[min(22rem,calc(100vw-2rem))] rounded-3xl border border-foreground/15 bg-surface/98 p-3 shadow-[0_32px_80px_-20px_rgba(0,0,0,0.7)] backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3 px-1.5 pb-2">
          <p className="font-display text-lg font-medium leading-tight">Notifications</p>
          {unread > 0 ? (
            <form action={markAllNotificationsReadAction}>
              <button
                type="submit"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-foreground/15 px-3 py-1.5 text-[11px] font-semibold text-muted transition-colors hover:border-accent hover:text-accent-strong"
              >
                <CheckCheck className="size-3.5" aria-hidden />
                Mark all read
              </button>
            </form>
          ) : null}
        </div>

        {error ? (
          <p className="rounded-2xl border border-danger/25 bg-danger/10 px-3.5 py-3 text-xs leading-5 text-danger">
            Notifications could not be loaded right now. Please try again.
          </p>
        ) : notifications.length === 0 ? (
          <div className="rounded-2xl border border-foreground/10 bg-background/50 px-4 py-5">
            <p className="text-sm font-medium text-foreground/90">You&apos;re all caught up.</p>
            <p className="mt-1 text-xs leading-5 text-muted">
              Enquiries, listing updates and saved-search matches will appear here.
            </p>
          </div>
        ) : (
          <ul className="max-h-80 space-y-1 overflow-y-auto pr-0.5">
            {notifications.map((item) => {
              const content = (
                <>
                  <span className="flex items-start justify-between gap-3">
                    <span className="text-xs font-semibold leading-5 text-foreground/95">
                      {item.title}
                    </span>
                    <span className="shrink-0 text-[10px] text-muted">
                      {formatDate(item.created_at)}
                    </span>
                  </span>
                  <span className="mt-1 block text-[11.5px] leading-5 text-muted">
                    {item.body}
                  </span>
                  {!item.is_read ? (
                    <span className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-accent">
                      <span className="size-1.5 rounded-full bg-accent" aria-hidden />
                      New
                    </span>
                  ) : null}
                </>
              )

              return (
                <li key={item.id}>
                  {item.link ? (
                    <Link
                      href={item.link}
                      className="block rounded-2xl border border-transparent px-3 py-2.5 transition-colors hover:border-foreground/10 hover:bg-background/55"
                    >
                      {content}
                    </Link>
                  ) : (
                    <div className="rounded-2xl border border-transparent px-3 py-2.5">
                      {content}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </details>
  )
}
