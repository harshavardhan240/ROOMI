'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowRight, Menu, X } from 'lucide-react'

import { BrandMark } from '@/components/brand/brand-mark'
import { useAuth } from '@/components/auth/auth-provider'
import { UserMenu } from '@/components/auth/user-menu'
import { cn } from '@/lib/cn'

const NAV_LINKS = [
  { href: '/', label: 'Home' },
  { href: '/about', label: 'About' },
  { href: '/listings', label: 'Browse' },
] as const

export function SiteHeader() {
  const pathname = usePathname()
  const { user } = useAuth()
  const [scrolled, setScrolled] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  useEffect(() => {
    function handleScroll() {
      setScrolled(window.scrollY > 16)
    }

    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const solid = scrolled || mobileOpen

  return (
    <header
      data-scrolled={solid}
      className={cn(
        'fixed inset-x-0 top-0 z-50 transition-all duration-300',
        solid
          ? 'border-b border-foreground/10 bg-[#17100d]/85 shadow-[0_18px_50px_-32px_rgba(0,0,0,0.8)] backdrop-blur-xl'
          : 'border-b border-transparent bg-transparent',
      )}
    >
      <div className="relative mx-auto flex h-16 w-full max-w-[1160px] items-center gap-5 px-5 sm:h-[4.5rem] sm:px-8">
        <Link href="/" className="rounded-md py-1" aria-label="Roomi home">
          <BrandMark />
        </Link>

        <nav aria-label="Main navigation" className="ml-2 hidden items-center gap-7 md:flex">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'relative py-1 text-[13.5px] font-medium transition-colors',
                  active ? 'text-foreground' : 'text-muted hover:text-foreground',
                )}
              >
                {link.label}
                {active ? (
                  <span
                    aria-hidden
                    className="absolute -bottom-0.5 left-0 h-px w-full bg-accent"
                  />
                ) : null}
              </Link>
            )
          })}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <UserMenu />
          ) : (
            <Link
              href="/login"
              className="group inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-4 py-2 text-[13px] font-semibold text-accent-ink transition hover:bg-dawn sm:px-5"
            >
              <span className="hidden sm:inline">Sign in / Sign up</span>
              <span className="sm:hidden">Sign in</span>
              <ArrowRight
                className="size-3.5 transition-transform group-hover:translate-x-0.5"
                aria-hidden
              />
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((current) => !current)}
            aria-expanded={mobileOpen}
            aria-controls="mobile-navigation"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            className="grid size-11 place-items-center rounded-full border border-foreground/15 text-foreground transition hover:border-foreground/30 md:hidden"
          >
            {mobileOpen ? (
              <X className="size-5" aria-hidden />
            ) : (
              <Menu className="size-5" aria-hidden />
            )}
          </button>
        </div>
      </div>

      <div
        id="mobile-navigation"
        className={cn(
          'overflow-hidden border-t border-foreground/10 bg-[#17100d]/95 backdrop-blur-xl transition-all duration-300 md:hidden',
          mobileOpen ? 'max-h-96 opacity-100' : 'max-h-0 border-transparent opacity-0',
        )}
      >
        <nav aria-label="Mobile navigation" className="mx-auto grid w-full max-w-[1160px] gap-1 px-5 py-4">
          {NAV_LINKS.map((link) => {
            const active = pathname === link.href
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex min-h-11 items-center justify-between rounded-full px-4 py-3 font-display text-lg font-medium transition-colors',
                  active ? 'bg-accent/15 text-accent-strong' : 'text-foreground hover:bg-foreground/5',
                )}
              >
                {link.label}
                <ArrowRight className="size-4 text-muted" aria-hidden />
              </Link>
            )
          })}
        </nav>
      </div>
    </header>
  )
}
