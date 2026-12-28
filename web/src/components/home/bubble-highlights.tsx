'use client'

import { useRef } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

import { cn } from '@/lib/cn'

gsap.registerPlugin(useGSAP, ScrollTrigger)

const BUBBLE_WORDS = [
  {
    word: 'easy reach',
    note: '0.4–4.2 km from SRM',
    mark: 'bg-accent/35',
    tilt: '-rotate-2',
  },
  {
    word: 'affordable prices',
    note: '₹7,200 – ₹15,500 / month',
    mark: 'bg-[#e9b26a]/35',
    tilt: 'rotate-1',
  },
  {
    word: 'student comfort',
    note: 'Verified · Wi-Fi, food, AC',
    mark: 'bg-[#8fbf9a]/35',
    tilt: '-rotate-1',
  },
] as const

function BubblePhrase({
  word,
  note,
  mark,
  tilt,
}: {
  word: string
  note: string
  mark: string
  tilt: string
}) {
  return (
    <span className="relative inline-block whitespace-nowrap">
      <span
        aria-hidden
        className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-3 -translate-x-1/2 sm:mb-4"
      >
        <span data-bubble className={cn('relative inline-flex', tilt)}>
          <span className="relative z-10 inline-flex items-center whitespace-nowrap rounded-2xl border border-accent/50 bg-[#f7ede2] px-3 py-1.5 font-sans text-[11px] font-semibold text-[#1d0d07] shadow-[0_16px_34px_-18px_rgba(0,0,0,0.7)] sm:px-4 sm:py-2 sm:text-sm">
            {note}
          </span>
          <span className="absolute left-1/2 top-full z-0 size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px] border-b border-r border-accent/50 bg-[#f7ede2] sm:size-3" />
        </span>
      </span>
      <span className="relative inline-block px-[0.06em]">
        <span
          data-bubble-mark
          aria-hidden
          className={cn(
            'absolute inset-x-0 bottom-[0.1em] top-[0.14em] origin-left rounded-[0.45em]',
            mark,
          )}
        />
        <span className="relative">{word}</span>
      </span>
    </span>
  )
}

/**
 * Scroll-driven phrase highlights: a marker sweep across each benefit phrase,
 * followed by a speech-bubble callout popping above it. Reduced-motion users
 * and no-JS visitors see the final highlighted state (CSS defaults).
 */
export function BubbleHighlights() {
  const sectionRef = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const media = gsap.matchMedia()

      media.add('(prefers-reduced-motion: no-preference)', () => {
        const bubbles = gsap.utils.toArray<HTMLElement>('[data-bubble]')
        const marks = gsap.utils.toArray<HTMLElement>('[data-bubble-mark]')

        gsap.set(bubbles, { autoAlpha: 0, scale: 0.55, y: 14 })
        gsap.set(marks, { scaleX: 0 })

        const timeline = gsap.timeline({
          defaults: { ease: 'power2.out' },
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 72%',
            end: 'bottom 58%',
            scrub: 0.6,
          },
        })

        bubbles.forEach((bubble, index) => {
          const mark = marks[index]
          const at = index

          if (mark) {
            timeline.to(mark, { scaleX: 1, duration: 0.5 }, at)
          }
          timeline.to(
            bubble,
            { autoAlpha: 1, scale: 1, y: 0, duration: 0.55, ease: 'back.out(2.2)' },
            at + 0.15,
          )
        })
      })

      return () => media.revert()
    },
    { scope: sectionRef },
  )

  return (
    <section
      ref={sectionRef}
      aria-labelledby="bubbles-heading"
      className="relative overflow-hidden border-t border-foreground/10 bg-[#130d0a] py-24 sm:py-32"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -right-32 top-1/2 size-96 -translate-y-1/2 rounded-full bg-accent/10 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-24 bottom-0 size-72 rounded-full bg-[#e9b26a]/5 blur-3xl"
      />
      <div className="relative mx-auto w-full max-w-[1160px] px-5 sm:px-8">
        <p className="inline-flex items-center gap-3 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
          Why students pick Roomi
          <span aria-hidden className="h-px w-8 bg-foreground/25" />
        </p>
        <h2
          id="bubbles-heading"
          className="mt-4 max-w-2xl text-balance font-display text-[clamp(2rem,4vw,3.2rem)] font-medium leading-[1.05] tracking-[-0.035em]"
        >
          Student rooms around campus with
        </h2>
        <ul className="mt-16 flex flex-wrap items-center gap-x-7 gap-y-16 font-display text-[clamp(1.9rem,4vw,3.1rem)] font-medium leading-[1.05] tracking-[-0.035em] sm:mt-20 sm:gap-x-10">
          {BUBBLE_WORDS.map((item) => (
            <li key={item.word}>
              <BubblePhrase {...item} />
            </li>
          ))}
        </ul>
        <p className="mt-12 max-w-xl text-sm leading-7 text-muted sm:text-[15px]">
          Every bubble is a promise we can back with data — real distances, real rents and verified
          owners, not marketing words.
        </p>
      </div>
    </section>
  )
}
