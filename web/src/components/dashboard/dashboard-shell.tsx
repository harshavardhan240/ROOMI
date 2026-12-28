import type { ReactNode } from 'react'
import { Building2, GraduationCap, ShieldCheck } from 'lucide-react'
import type { Role } from '@roomi/shared/constants'

import { DashboardNav, type DashboardNavItem } from '@/components/dashboard/dashboard-nav'
import { NotificationBell, type NotificationItem } from '@/components/dashboard/notification-bell'
import { cn } from '@/lib/cn'

const ROLE_CHROME: Record<
  Role,
  {
    label: string
    tagline: string
    icon: typeof GraduationCap
    badgeClass: string
    glowClass: string
  }
> = {
  student: {
    label: 'Student workspace',
    tagline: 'Rooms shortlisted around campus',
    icon: GraduationCap,
    badgeClass: 'border-accent/35 bg-accent/10 text-accent',
    glowClass:
      'bg-[radial-gradient(ellipse_at_14%_0%,rgba(232,117,87,0.17),transparent_58%)]',
  },
  owner: {
    label: 'Owner studio',
    tagline: 'Listings, leads and occupancy',
    icon: Building2,
    badgeClass: 'border-warning/35 bg-warning/10 text-warning',
    glowClass:
      'bg-[radial-gradient(ellipse_at_86%_0%,rgba(244,192,122,0.14),transparent_58%)]',
  },
  admin: {
    label: 'Admin console',
    tagline: 'Moderation and trust queue',
    icon: ShieldCheck,
    badgeClass: 'border-success/35 bg-success/10 text-success',
    glowClass:
      'bg-[radial-gradient(ellipse_at_50%_0%,rgba(143,224,180,0.13),transparent_58%)]',
  },
}

export function DashboardShell({
  role,
  displayName,
  email,
  navItems,
  notifications,
  notificationsError,
  children,
}: {
  role: Role
  displayName: string
  email: string
  navItems: DashboardNavItem[]
  notifications: NotificationItem[]
  notificationsError?: boolean
  children: ReactNode
}) {
  const chrome = ROLE_CHROME[role]
  const Icon = chrome.icon

  return (
    <div data-dashboard-role={role} className="relative overflow-hidden pb-24 pt-24 sm:pt-32">
      <div
        aria-hidden
        className={cn('pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem]', chrome.glowClass)}
      />

      <div className="mx-auto w-full max-w-[1160px] px-4 sm:px-8">
        <div className="rounded-[1.75rem] border border-foreground/10 bg-surface/80 p-3 shadow-[0_28px_80px_-54px_rgba(0,0,0,0.95)] backdrop-blur-xl sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3 px-1 sm:px-2">
              <span
                className={cn(
                  'grid size-10 shrink-0 place-items-center rounded-full border',
                  chrome.badgeClass,
                )}
              >
                <Icon className="size-[18px]" aria-hidden />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">
                  {chrome.label}
                </p>
                <p className="truncate text-sm font-medium text-foreground/95">
                  {displayName}
                  <span className="hidden text-muted sm:inline"> · {chrome.tagline}</span>
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
              <span className="hidden max-w-[13rem] truncate px-2 text-xs text-muted lg:inline">
                {email}
              </span>
              <NotificationBell notifications={notifications} error={notificationsError} />
            </div>
          </div>

          <div className="mt-3 border-t border-foreground/10 pt-3">
            <DashboardNav
              items={navItems}
              ariaLabel={
                role === 'student'
                  ? 'Student dashboard navigation'
                  : role === 'owner'
                    ? 'Owner dashboard navigation'
                    : 'Admin dashboard navigation'
              }
            />
          </div>
        </div>

        <div className="mt-8">{children}</div>
      </div>
    </div>
  )
}
