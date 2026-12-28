'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import {
  BarChart3,
  Bell,
  Bookmark,
  ClipboardList,
  Clock,
  CreditCard,
  Eye,
  Flag,
  Heart,
  Home,
  Inbox,
  ListChecks,
  Megaphone,
  MessageSquare,
  PlusCircle,
  ShieldCheck,
  ShieldAlert,
  Star,
  UserRound,
} from 'lucide-react'

import { cn } from '@/lib/cn'

const ICONS = {
  home: Home,
  saved: Heart,
  clock: Clock,
  star: Star,
  bell: Bell,
  message: MessageSquare,
  user: UserRound,
  shield: ShieldCheck,
  list: ListChecks,
  eye: Eye,
  analytics: BarChart3,
  promote: Megaphone,
  payments: CreditCard,
  flag: Flag,
  plus: PlusCircle,
  safety: ShieldAlert,
  bookmark: Bookmark,
  clipboard: ClipboardList,
  inbox: Inbox,
} as const

export type DashboardIconKey = keyof typeof ICONS

export interface DashboardNavItem {
  href: string
  label: string
  icon: DashboardIconKey
  exact?: boolean
}

export function DashboardNav({
  items,
  ariaLabel,
}: {
  items: DashboardNavItem[]
  ariaLabel: string
}) {
  const pathname = usePathname()

  return (
    <nav aria-label={ariaLabel} className="flex flex-wrap items-center gap-1.5">
      {items.map((item) => {
        const Icon = ICONS[item.icon] ?? Home
        const active = item.exact
          ? pathname === item.href
          : pathname === item.href || pathname.startsWith(`${item.href}/`)
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors',
              active
                ? 'border-accent bg-accent text-accent-foreground'
                : 'border-foreground/12 bg-background/40 text-muted hover:border-foreground/30 hover:text-foreground',
            )}
          >
            <Icon className="size-3.5 shrink-0" aria-hidden />
            <span className="whitespace-nowrap">{item.label}</span>
          </Link>
        )
      })}
    </nav>
  )
}
