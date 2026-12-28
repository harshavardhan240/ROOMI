'use client'

import { useEffect, useRef } from 'react'
import Link from 'next/link'
import gsap from 'gsap'
import { ArrowRight } from 'lucide-react'

import { cn } from '@/lib/cn'

interface MagneticLinkProps {
  href: string
  children: React.ReactNode
  variant?: 'primary' | 'secondary'
  className?: string
}

/**
 * Cursor-following CTA. The offset is capped at a few pixels so the button
 * still feels anchored; keyboard and reduced-motion users get a plain link.
 */
export function MagneticLink({
  href,
  children,
  variant = 'primary',
  className,
}: MagneticLinkProps) {
  const linkRef = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    const element = linkRef.current
    return () => {
      if (element) gsap.killTweensOf(element)
    }
  }, [])

  function handlePointerMove(event: React.PointerEvent<HTMLAnchorElement>) {
    const element = event.currentTarget
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const bounds = element.getBoundingClientRect()
    const offsetX = event.clientX - bounds.left - bounds.width / 2
    const offsetY = event.clientY - bounds.top - bounds.height / 2

    gsap.to(element, {
      x: offsetX * 0.16,
      y: offsetY * 0.22,
      duration: 0.45,
      ease: 'power3.out',
      overwrite: 'auto',
    })
  }

  function handlePointerLeave(event: React.PointerEvent<HTMLAnchorElement>) {
    gsap.to(event.currentTarget, {
      x: 0,
      y: 0,
      duration: 0.8,
      ease: 'elastic.out(1, 0.4)',
      overwrite: 'auto',
    })
  }

  return (
    <Link
      ref={linkRef}
      href={href}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        'group inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full px-6 py-3 text-sm font-semibold tracking-[-0.01em] transition-colors',
        variant === 'primary'
          ? 'bg-accent text-accent-ink shadow-[0_18px_44px_-22px_rgba(232,117,87,0.85)] hover:bg-dawn'
          : 'border border-foreground/25 bg-transparent text-foreground hover:border-accent hover:text-accent-strong',
        className,
      )}
    >
      {children}
      <span
        aria-hidden
        className="relative flex size-4 items-center justify-center overflow-hidden"
      >
        <ArrowRight className="absolute size-4 transition-transform duration-300 group-hover:translate-x-5" />
        <ArrowRight className="absolute size-4 -translate-x-5 transition-transform duration-300 group-hover:translate-x-0" />
      </span>
    </Link>
  )
}
