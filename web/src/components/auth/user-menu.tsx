'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import {
  ChevronDown,
  Compass,
  Heart,
  Inbox,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  PlusCircle,
  Settings,
  ShieldCheck,
} from 'lucide-react'

import { signOutAction } from '@/actions/auth'
import { ROLE_LABELS } from '@roomi/shared/constants'

import { cn } from '@/lib/cn'
import { roleHomePath } from '@/lib/auth/redirect'
import { useAuth } from './auth-provider'
import { UserAvatar } from './user-avatar'

const MENU_LINK_CLASS =
  'flex items-center gap-3 rounded-full px-3.5 py-2.5 text-sm text-foreground/90 transition hover:bg-surface-raised hover:text-accent-strong'

export function UserMenu() {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    function handlePointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [open])

  if (!user) return null

  const displayName = user.fullName.trim() || user.email.split('@')[0] || 'Roomi member'
  const homePath = roleHomePath(user.role)
  const homeLabel =
    user.role === 'student' ? 'Student home' : user.role === 'owner' ? 'Owner overview' : 'Admin console'

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${displayName}`}
        className="flex min-h-11 items-center gap-1.5 rounded-full border border-foreground/15 bg-surface/70 p-1 pr-2 transition hover:border-foreground/30"
      >
        <UserAvatar userId={user.id} name={displayName} className="size-8 text-[10px]" />
        <ChevronDown
          className={cn('size-4 text-muted transition-transform', open && 'rotate-180')}
          aria-hidden
        />
      </button>

      <div
        role="menu"
        aria-label="Account"
        className={cn(
          'absolute right-0 top-full z-50 mt-3 w-64 origin-top-right rounded-2xl border border-foreground/15 bg-surface/95 p-2 shadow-[0_28px_70px_-20px_rgba(0,0,0,0.65)] backdrop-blur-xl transition duration-200',
          open
            ? 'visible scale-100 opacity-100'
            : 'pointer-events-none invisible scale-95 opacity-0',
        )}
      >
        <div className="flex items-center gap-3 rounded-xl bg-background/60 px-3 py-3">
          <UserAvatar userId={user.id} name={displayName} className="size-10 text-xs" />
          <div className="min-w-0">
            <p className="truncate font-display text-base font-medium leading-tight">
              {displayName}
            </p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
        </div>

        <p className="mt-2 px-3.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">
          {ROLE_LABELS[user.role]} account
        </p>

        <div className="mt-1.5 space-y-0.5">
          <Link href={homePath} role="menuitem" onClick={() => setOpen(false)} className={MENU_LINK_CLASS}>
            <LayoutDashboard className="size-4 text-muted" aria-hidden />
            {homeLabel}
          </Link>
          {user.role === 'student' ? (
            <>
              <Link
                href="/student/saved"
                role="menuitem"
                onClick={() => setOpen(false)}
                className={MENU_LINK_CLASS}
              >
                <Heart className="size-4 text-muted" aria-hidden />
                Saved rooms
              </Link>
              <Link
                href="/student/enquiries"
                role="menuitem"
                onClick={() => setOpen(false)}
                className={MENU_LINK_CLASS}
              >
                <MessageCircle className="size-4 text-muted" aria-hidden />
                Enquiries
              </Link>
            </>
          ) : null}
          {user.role === 'owner' ? (
            <>
              <Link
                href="/owner/listings"
                role="menuitem"
                onClick={() => setOpen(false)}
                className={MENU_LINK_CLASS}
              >
                <LayoutDashboard className="size-4 text-muted" aria-hidden />
                My listings
              </Link>
              <Link
                href="/owner/enquiries"
                role="menuitem"
                onClick={() => setOpen(false)}
                className={MENU_LINK_CLASS}
              >
                <MessageCircle className="size-4 text-muted" aria-hidden />
                Enquiries
              </Link>
              <Link
                href="/owner/inquiries"
                role="menuitem"
                onClick={() => setOpen(false)}
                className={MENU_LINK_CLASS}
              >
                <Inbox className="size-4 text-muted" aria-hidden />
                Inquiries
              </Link>
              <Link
                href="/owner/listings/new"
                role="menuitem"
                onClick={() => setOpen(false)}
                className={MENU_LINK_CLASS}
              >
                <PlusCircle className="size-4 text-muted" aria-hidden />
                Add a listing
              </Link>
            </>
          ) : null}
          {user.role === 'admin' ? (
            <>
              <Link
                href="/admin/listings"
                role="menuitem"
                onClick={() => setOpen(false)}
                className={MENU_LINK_CLASS}
              >
                <ShieldCheck className="size-4 text-muted" aria-hidden />
                Moderation queue
              </Link>
              <Link
                href="/admin/reports"
                role="menuitem"
                onClick={() => setOpen(false)}
                className={MENU_LINK_CLASS}
              >
                <MessageCircle className="size-4 text-muted" aria-hidden />
                Reports
              </Link>
            </>
          ) : null}
          <Link
            href={`${homePath}/profile`}
            role="menuitem"
            onClick={() => setOpen(false)}
            className={MENU_LINK_CLASS}
          >
            <Settings className="size-4 text-muted" aria-hidden />
            Account settings
          </Link>
          <Link
            href="/listings"
            role="menuitem"
            onClick={() => setOpen(false)}
            className={MENU_LINK_CLASS}
          >
            <Compass className="size-4 text-muted" aria-hidden />
            Browse rooms
          </Link>
        </div>

        <div className="my-1.5 h-px bg-foreground/10" />

        <form action={signOutAction}>
          <button
            type="submit"
            role="menuitem"
            className="flex w-full items-center gap-3 rounded-full px-3.5 py-2.5 text-left text-sm text-foreground/90 transition hover:bg-surface-raised hover:text-danger"
          >
            <LogOut className="size-4 text-muted" aria-hidden />
            Sign out
          </button>
        </form>
      </div>
    </div>
  )
}
