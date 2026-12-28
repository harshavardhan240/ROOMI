'use client'

import { useRef } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ArrowDown, Check, MapPin } from 'lucide-react'

import { ListingArt } from '@/components/listings/listing-art'
import { MagneticLink } from '@/components/ui/magnetic-link'
import { siteConfig } from '@/config/site'
import { formatRent } from '@/lib/format'

gsap.registerPlugin(useGSAP)

const FACTS = ['Verified listings', 'Real campus distances', 'Direct owner contact'] as const

export function Hero() {
  const sectionRef = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

      const timeline = gsap.timeline({ defaults: { ease: 'power3.out' } })

      timeline
        .from('[data-hero-reveal]', {
          y: 26,
          opacity: 0,
          duration: 0.85,
          stagger: 0.1,
          delay: 0.1,
        })
        .from(
          '[data-hero-figure]',
          {
            opacity: 0,
            y: 32,
            scale: 0.97,
            duration: 1.05,
            clearProps: 'transform',
          },
          0.25,
        )
        .from(
          '[data-hero-quote]',
          {
            opacity: 0,
            y: 22,
            rotate: -3,
            duration: 0.8,
            ease: 'back.out(1.5)',
            clearProps: 'transform',
          },
          '-=0.45',
        )
    },
    { scope: sectionRef },
  )

  return (
    <section
      ref={sectionRef}
      className="relative isolate overflow-hidden pb-16 pt-28 sm:pb-20 sm:pt-32 lg:pt-36"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle_at_18%_12%,rgba(232,117,87,0.14),transparent_40%),radial-gradient(circle_at_86%_70%,rgba(232,117,87,0.06),transparent_34%)]"
      />
      <div aria-hidden className="grain pointer-events-none absolute inset-0 -z-10 opacity-70" />

      <div className="relative mx-auto grid w-full max-w-[1160px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-[0.92fr_1.08fr] lg:gap-16">
        <div>
          <p
            data-hero-reveal
            className="flex items-center gap-3 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent"
          >
            For students, by neighbours · {siteConfig.primaryCollege.city}
            <span aria-hidden className="h-px w-8 bg-foreground/25" />
          </p>

          <h1
            data-hero-reveal
            className="mt-5 max-w-[10ch] text-balance font-display text-[clamp(3.1rem,8.8vw,5.7rem)] font-medium leading-[0.93] tracking-[-0.045em]"
          >
            A room that feels like <em className="italic text-accent">yours.</em>
          </h1>

          <p data-hero-reveal className="mt-5 max-w-[42ch] text-[15px] leading-7 text-muted">
            Real homes around {siteConfig.primaryCollege.shortName}, introduced by the people who
            actually own them. Honest photos, honest prices, no pressure.
          </p>

          <div
            data-hero-reveal
            aria-hidden
            className="my-6 h-px w-full max-w-[360px] bg-foreground/10"
          />

          <p data-hero-reveal className="flex items-start gap-2 text-xs leading-6 text-muted">
            <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-accent" />
            <span>
              <strong className="font-semibold text-foreground">
                Verified rooms, real distances.
              </strong>{' '}
              No broker in the middle and no guesswork at the gate.
            </span>
          </p>

          <div data-hero-reveal className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
            <MagneticLink href="/listings">Find a room</MagneticLink>
            <a
              href="#story"
              className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-foreground/25 px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
            >
              See how it works
              <ArrowDown
                className="size-4 transition-transform group-hover:translate-y-0.5"
                aria-hidden
              />
            </a>
          </div>

          <ul
            data-hero-reveal
            className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted"
          >
            {FACTS.map((fact) => (
              <li key={fact} className="inline-flex items-center gap-1.5">
                <Check className="size-3.5 text-accent" aria-hidden />
                {fact}
              </li>
            ))}
          </ul>

          <p data-hero-reveal className="mt-3 text-[11px] text-muted/80">
            Free for students · Preview listings are demo data
          </p>
        </div>

        <figure data-hero-figure className="relative mx-auto w-full max-w-[560px] lg:max-w-none">
          <div className="relative aspect-[3/3.4] overflow-hidden rounded-2xl border border-foreground/10 bg-surface shadow-[0_36px_90px_-46px_rgba(0,0,0,0.85)]">
            <ListingArt variant="dawn" className="absolute inset-0 h-full w-full" />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(23,16,13,0.05)_0%,rgba(23,16,13,0.12)_58%,rgba(23,16,13,0.58)_100%)]"
            />
            <div className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full border border-foreground/15 bg-[#17100d]/75 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-foreground/90 backdrop-blur">
              <MapPin className="size-3 text-accent" aria-hidden />
              Ramapuram · Chennai
            </div>
            <div className="absolute bottom-4 right-4 rounded-full border border-foreground/15 bg-[#17100d]/75 px-3 py-1.5 text-[10px] font-medium tracking-[0.04em] text-foreground/85 backdrop-blur">
              A Roomi story
            </div>
          </div>

          <figcaption className="flex items-center justify-between gap-3 px-0.5 pt-3 text-[10.5px] tracking-[0.04em] text-muted">
            <span>Bharathi Salai · Ramapuram</span>
            <span>{formatRent(12000)} / month</span>
          </figcaption>

          <div
            data-hero-quote
            className="absolute bottom-14 left-3 w-[220px] rounded-xl border border-foreground/15 bg-surface/95 p-3.5 shadow-[0_24px_60px_rgba(0,0,0,0.45)] sm:-left-5 sm:bottom-16 sm:w-[236px]"
          >
            <p className="font-display text-[15px] font-medium leading-snug text-foreground">
              “I could walk to class in four minutes.”
            </p>
            <p className="mt-2 flex items-center gap-2 text-[10.5px] text-muted">
              <span aria-hidden className="size-1.5 rounded-full bg-accent" />
              Priya · 3rd year, {siteConfig.primaryCollege.shortName}
            </p>
          </div>
        </figure>
      </div>

      <a
        href="#story"
        aria-label="Scroll to the room story"
        className="group absolute bottom-4 left-1/2 hidden -translate-x-1/2 flex-col items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-muted transition-colors hover:text-accent-strong sm:flex"
      >
        Scroll to wake up
        <span className="relative h-9 w-px overflow-hidden rounded-full bg-foreground/15">
          <span className="animate-cue absolute inset-x-0 top-0 h-4 rounded-full bg-accent" />
        </span>
      </a>
    </section>
  )
}
