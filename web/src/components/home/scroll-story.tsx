'use client'

import { useRef } from 'react'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ArrowRight, Sparkles, Star } from 'lucide-react'

import {
  LISTING_ART_VARIANTS,
  ListingArt,
  type ListingArtVariant,
} from '@/components/listings/listing-art'
import { MagneticLink } from '@/components/ui/magnetic-link'
import { formatRent } from '@/lib/format'
import { artVariantForId, listingPhotoUrl } from '@/lib/listings'
import type { BrowseListing } from '@/lib/listings-filters'

gsap.registerPlugin(useGSAP, ScrollTrigger)

const PHASES = [
  {
    kicker: 'Phase 01 · Still dreaming',
    title: 'The campus is quiet.',
    body: 'Your room is a short walk from everything that matters. No 6 a.m. commute, no guessing which neighbourhood is actually close.',
  },
  {
    kicker: 'Phase 02 · Morning light',
    title: 'Wake up somewhere yours.',
    body: 'Morning arrives and you sit up on your own bed. Sunlight, a desk that fits your laptop and a window that does not face a wall.',
  },
  {
    kicker: 'Phase 03 · Desk time',
    title: 'Everything within easy reach.',
    body: 'Walk three steps to your chair, open the laptop and settle in. Every Roomi listing shows its real distance from SRM Ramapuram.',
  },
  {
    kicker: 'Phase 04 · Find your room',
    title: 'Find your room. Live your dream.',
    body: 'Verified listings, honest prices and a direct line to the owner. Start browsing around campus.',
  },
] as const

type SceneTimes = {
  light: number
  walk: number
  study: number
  zoom?: number
  zoomDuration?: number
  walkStartX: number
  walkDistance: number
  walkDuration: number
}

/**
 * Scene beats shared by the pinned desktop story and the mobile play-on-view.
 * Everything animates opacity/transform only; the colour change is two stacked
 * overlays crossfading, not an SVG repaint.
 */
function addSceneBeats(
  timeline: gsap.core.Timeline,
  times: SceneTimes,
  section: HTMLElement | null,
) {
  const {
    light,
    walk,
    study,
    zoom,
    zoomDuration = 1.7,
    walkStartX,
    walkDistance,
    walkDuration,
  } = times
  const walkEnd = walk + walkDuration

  timeline
    .to('[data-night-overlay]', { opacity: 0, duration: 1 }, light)
    .to('[data-dawn-overlay]', { opacity: 0.6, duration: 1 }, light)
    .to('[data-dawn-sun]', { opacity: 1, duration: 0.8 }, light)
    .to('[data-moon]', { opacity: 0, duration: 0.8 }, light)
    .to('[data-lamp-glow]', { opacity: 1, duration: 0.7 }, light)
    .to('[data-zzz]', { opacity: 0, duration: 0.2 }, light)
    .to('[data-pose="sleep"]', { opacity: 0, duration: 0.25 }, light)
    .fromTo(
      '[data-pose="sit"]',
      { opacity: 0, scale: 0.94 },
      {
        opacity: 1,
        scale: 1,
        duration: 0.4,
        ease: 'back.out(1.5)',
        transformOrigin: '50% 100%',
        immediateRender: false,
      },
      light + 0.15,
    )
    .to('[data-pose="sit"]', { opacity: 0, duration: 0.2 }, walk - 0.25)
    .to('[data-pose="walk"]', { opacity: 1, duration: 0.2 }, walk - 0.1)
    .to('[data-walk]', { x: walkStartX + walkDistance, duration: walkDuration, ease: 'none' }, walk)

  const stepCount = 5
  const stepDuration = walkDuration / stepCount

  for (let step = 0; step < stepCount; step += 1) {
    const at = walk + step * stepDuration
    const forward = step % 2 === 0

    timeline
      .to(
        '[data-leg-front]',
        {
          rotation: forward ? 18 : -18,
          svgOrigin: '0 -34',
          duration: stepDuration,
          ease: 'sine.inOut',
        },
        at,
      )
      .to(
        '[data-leg-back]',
        {
          rotation: forward ? -18 : 18,
          svgOrigin: '0 -34',
          duration: stepDuration,
          ease: 'sine.inOut',
        },
        at,
      )
      .to(
        '[data-arm-front]',
        {
          rotation: forward ? -14 : 14,
          svgOrigin: '6 -66',
          duration: stepDuration,
          ease: 'sine.inOut',
        },
        at,
      )
      .to(
        '[data-arm-back]',
        {
          rotation: forward ? 14 : -14,
          svgOrigin: '-4 -66',
          duration: stepDuration,
          ease: 'sine.inOut',
        },
        at,
      )
  }

  timeline
    .to('[data-pose="walk"]', { opacity: 0, duration: 0.18 }, walkEnd - 0.08)
    .to('[data-pose="study"]', { opacity: 1, duration: 0.25 }, walkEnd + 0.05)
    .to(
      '[data-laptop-screen]',
      { opacity: 1, scaleY: 1, duration: 0.35, ease: 'back.out(1.5)' },
      study,
    )
    .to('[data-laptop-glow]', { opacity: 1, duration: 0.35 }, study + 0.1)

  if (zoom !== undefined) {
    timeline
      .fromTo(
        '[data-zoom-overlay]',
        { autoAlpha: 0 },
        { autoAlpha: 1, duration: 0.12, ease: 'none', immediateRender: false },
        zoom,
      )
      .fromTo(
        '[data-zoom-overlay]',
        {
          x: () => measureZoom(section).x,
          y: () => measureZoom(section).y,
          scaleX: () => measureZoom(section).scaleX,
          scaleY: () => measureZoom(section).scaleY,
          transformOrigin: '0 0',
        },
        {
          x: 0,
          y: 0,
          scaleX: 1,
          scaleY: 1,
          duration: zoomDuration,
          ease: 'power2.inOut',
          immediateRender: false,
        },
        zoom,
      )
  }
}

/**
 * Measures the laptop screen rect (an unscaled SVG target) relative to the
 * story section, so the zoom overlay can start exactly on the screen and end
 * covering the pinned viewport. Safe to call at any scroll position because
 * both rects move together with the page.
 */
function measureZoom(section: HTMLElement | null) {
  const target = section?.querySelector<SVGRectElement>('[data-laptop-target]')

  if (!section || !target) {
    return { x: 0, y: 0, scaleX: 0.08, scaleY: 0.08 }
  }

  const sectionRect = section.getBoundingClientRect()
  const targetRect = target.getBoundingClientRect()

  return {
    x: targetRect.left - sectionRect.left,
    y: targetRect.top - sectionRect.top,
    scaleX: targetRect.width / sectionRect.width,
    scaleY: targetRect.height / sectionRect.height,
  }
}

function artForId(id: string): ListingArtVariant {
  return LISTING_ART_VARIANTS[artVariantForId(id) % LISTING_ART_VARIANTS.length] ?? 'dusk'
}

export function ScrollStory({ featured }: { featured: BrowseListing[] }) {
  const sectionRef = useRef<HTMLElement>(null)

  useGSAP(
    () => {
      const media = gsap.matchMedia()

      media.add('(min-width: 1024px) and (prefers-reduced-motion: no-preference)', () => {
        let cancelled = false

        gsap.set('[data-pose="sit"], [data-pose="walk"], [data-pose="study"]', { opacity: 0 })
        gsap.set('[data-walk]', { x: 228, y: 398 })
        gsap.set('[data-laptop-screen]', {
          opacity: 0,
          scaleY: 0.04,
          transformOrigin: '50% 100%',
        })
        gsap.set('[data-laptop-glow]', { opacity: 0 })
        gsap.set('[data-lamp-glow]', { opacity: 0 })
        gsap.set('[data-dawn-overlay]', { opacity: 0 })
        gsap.set('[data-night-overlay]', { opacity: 0.42 })
        gsap.set('[data-progress-fill]', { scaleX: 0 })
        gsap.set('[data-phase]', { opacity: 0, y: 26 })
        gsap.set('[data-phase="0"]', { opacity: 1, y: 0 })

        const timeline = gsap.timeline({
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top top',
            end: '+=400%',
            pin: true,
            scrub: 1,
            anticipatePin: 1,
            invalidateOnRefresh: true,
          },
        })

        // Phase copy: one block hands over to the next as the story moves on.
        timeline
          .to('[data-progress-fill]', { scaleX: 1, duration: 8, ease: 'none' }, 0)
          .to('[data-phase="0"]', { opacity: 0, y: -22, duration: 0.25 }, 1.05)
          .to('[data-phase="1"]', { opacity: 1, y: 0, duration: 0.25 }, 1.3)
          .to('[data-phase="1"]', { opacity: 0, y: -22, duration: 0.25 }, 2.95)
          .to('[data-phase="2"]', { opacity: 1, y: 0, duration: 0.25 }, 3.2)
          .to('[data-phase="2"]', { opacity: 0, y: -22, duration: 0.25 }, 5.1)
          .to('[data-phase="3"]', { opacity: 1, y: 0, duration: 0.25 }, 5.35)

        addSceneBeats(
          timeline,
          {
            light: 1,
            walk: 3.25,
            walkDuration: 1.5,
            study: 4.95,
            zoom: 6,
            zoomDuration: 1.7,
            walkStartX: 228,
            walkDistance: 216,
          },
          sectionRef.current,
        )

        void document.fonts.ready.then(() => {
          if (!cancelled) ScrollTrigger.refresh()
        })

        return () => {
          cancelled = true
        }
      })

      media.add('(max-width: 1023px) and (prefers-reduced-motion: no-preference)', () => {
        gsap.set('[data-pose="sit"], [data-pose="walk"], [data-pose="study"]', { opacity: 0 })
        gsap.set('[data-walk]', { x: 228, y: 398 })
        gsap.set('[data-laptop-screen]', {
          opacity: 0,
          scaleY: 0.04,
          transformOrigin: '50% 100%',
        })
        gsap.set('[data-laptop-glow]', { opacity: 0 })
        gsap.set('[data-lamp-glow]', { opacity: 0 })
        gsap.set('[data-dawn-overlay]', { opacity: 0 })
        gsap.set('[data-night-overlay]', { opacity: 0.42 })

        const timeline = gsap.timeline({
          delay: 0.4,
          scrollTrigger: {
            trigger: '[data-story-scene]',
            start: 'top 78%',
            once: true,
          },
        })

        addSceneBeats(
          timeline,
          {
            light: 1,
            walk: 2.4,
            walkDuration: 1.2,
            study: 3.8,
            walkStartX: 228,
            walkDistance: 216,
          },
          null,
        )
      })

      media.add('(prefers-reduced-motion: reduce)', () => {
        gsap.set('[data-pose="sleep"], [data-pose="sit"], [data-pose="walk"]', { opacity: 0 })
        gsap.set('[data-pose="study"]', { opacity: 1 })
        gsap.set('[data-laptop-screen]', { opacity: 1, scaleY: 1 })
        gsap.set('[data-laptop-glow], [data-lamp-glow], [data-dawn-sun]', { opacity: 1 })
        gsap.set('[data-night-overlay], [data-zzz], [data-moon]', { opacity: 0 })
        gsap.set('[data-dawn-overlay]', { opacity: 0.6 })
        gsap.set('[data-progress-fill]', { scaleX: 1 })
        gsap.set('[data-phase="0"], [data-phase="1"], [data-phase="2"]', { display: 'none' })
      })

      return () => media.revert()
    },
    { scope: sectionRef },
  )

  return (
    <section
      ref={sectionRef}
      id="story"
      aria-labelledby="story-heading"
      className="relative overflow-hidden bg-[linear-gradient(180deg,#17100d_0%,#1f1511_50%,#17100d_100%)] py-20 lg:h-svh lg:py-0"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-0 h-px w-2/3 -translate-x-1/2 bg-gradient-to-r from-transparent via-foreground/15 to-transparent"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -left-40 top-1/3 size-96 rounded-full bg-accent/10 blur-3xl"
      />

      <div className="relative mx-auto grid h-full w-full max-w-[1160px] items-center gap-10 px-5 sm:px-8 lg:grid-cols-[0.88fr_1.12fr] lg:gap-14 lg:pb-8 lg:pt-24">
        <div>
          <p className="inline-flex items-center gap-3 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
            A Roomi story
            <span aria-hidden className="h-px w-8 bg-foreground/25" />
          </p>
          <h2
            id="story-heading"
            className="mt-3 max-w-md font-display text-[clamp(2rem,3.6vw,2.9rem)] font-medium leading-[1.05] tracking-[-0.035em]"
          >
            Night to morning, one <em className="italic text-accent">room</em> at a time.
          </h2>

          <div className="relative mt-8 hidden min-h-[320px] lg:block">
            {PHASES.map((phase, index) => (
              <div key={phase.kicker} data-phase={index} className="absolute inset-0">
                <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-muted">
                  {phase.kicker}
                </p>
                <h3 className="mt-3 max-w-md font-display text-[2.5rem] font-medium leading-[1.05] tracking-[-0.035em]">
                  {phase.title}
                </h3>
                <p className="mt-4 max-w-md text-sm leading-7 text-muted sm:text-base">
                  {phase.body}
                </p>
                {index === PHASES.length - 1 ? (
                  <div className="mt-6">
                    <MagneticLink href="/listings">Browse rooms</MagneticLink>
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          <div className="mt-8 hidden items-center gap-4 lg:flex">
            <div className="h-1 w-40 overflow-hidden rounded-full bg-foreground/10">
              <div
                data-progress-fill
                className="h-full origin-left scale-x-0 rounded-full bg-accent"
              />
            </div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-muted">
              Scroll to wake up
            </p>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-[560px] lg:max-w-none">
          <div
            data-story-scene
            className="relative overflow-hidden rounded-[2rem] border border-foreground/10 bg-surface shadow-[0_40px_100px_-40px_rgba(0,0,0,0.85)]"
          >
            <div className="relative aspect-[640/520] w-full">
              <svg
                viewBox="0 0 640 520"
                role="img"
                aria-label="An illustrated room at night. A student sleeps, wakes and sits on the bed as morning light fills the room, walks to a desk, sits on a chair and opens a laptop showing Roomi."
                className="absolute inset-0 h-full w-full"
              >
                <defs>
                  <linearGradient id="story-sky" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#7d5b86" />
                    <stop offset="1" stopColor="#f0a785" />
                  </linearGradient>
                  <radialGradient id="story-lamp-glow">
                    <stop offset="0" stopColor="#ffd08a" stopOpacity="0.55" />
                    <stop offset="1" stopColor="#ffd08a" stopOpacity="0" />
                  </radialGradient>
                  <radialGradient id="story-screen-glow">
                    <stop offset="0" stopColor="#ffd08a" stopOpacity="0.5" />
                    <stop offset="1" stopColor="#ffd08a" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Room shell */}
                <rect width="640" height="520" fill="#2e1f18" />
                <rect y="400" width="640" height="120" fill="#221611" />
                <rect y="396" width="640" height="4" fill="#170e0a" />
                <ellipse cx="320" cy="456" rx="252" ry="48" fill="#3a261d" />
                <ellipse cx="320" cy="456" rx="200" ry="36" fill="#463025" />

                {/* Window */}
                <g>
                  <rect x="34" y="52" width="224" height="180" rx="22" fill="#f7ede2" />
                  <rect x="46" y="64" width="200" height="156" rx="14" fill="url(#story-sky)" />
                  <g data-dawn-sun opacity="0">
                    <circle cx="196" cy="104" r="32" fill="#ffc247" opacity="0.35" />
                    <circle cx="196" cy="104" r="17" fill="#ffd772" />
                  </g>
                  <g data-moon>
                    <circle cx="196" cy="102" r="15" fill="#fff4d6" />
                    <circle cx="190" cy="97" r="3.5" fill="#efdcb4" opacity="0.8" />
                    <circle cx="200" cy="108" r="2.4" fill="#efdcb4" opacity="0.7" />
                  </g>
                  <g fill="#ffffff" opacity="0.85">
                    <circle cx="80" cy="90" r="2" />
                    <circle cx="108" cy="78" r="1.3" />
                    <circle cx="92" cy="128" r="1.5" />
                    <circle cx="164" cy="82" r="1.4" />
                    <circle cx="180" cy="146" r="1.6" />
                    <circle cx="120" cy="168" r="1.2" />
                    <circle cx="70" cy="180" r="1.4" />
                    <circle cx="218" cy="120" r="1.3" />
                  </g>
                  <rect x="142" y="64" width="8" height="156" fill="#f7ede2" />
                  <rect x="46" y="136" width="200" height="8" fill="#f7ede2" />
                  <rect x="28" y="226" width="236" height="10" rx="5" fill="#b99474" />
                  <rect x="26" y="52" width="18" height="184" rx="9" fill="#e3cdb8" />
                  <rect x="248" y="52" width="18" height="184" rx="9" fill="#e3cdb8" />
                </g>

                {/* Poster */}
                <g>
                  <rect x="448" y="62" width="96" height="124" rx="10" fill="#d9bfa6" />
                  <rect x="456" y="70" width="80" height="108" rx="6" fill="#e9b26a" />
                  <circle cx="496" cy="110" r="20" fill="#e87557" opacity="0.95" />
                  <path d="M468 168 Q496 140 524 168 Z" fill="#c55f44" opacity="0.85" />
                  <circle cx="486" cy="102" r="3" fill="#8a3d2c" opacity="0.5" />
                </g>

                {/* Bed */}
                <g>
                  <rect x="30" y="282" width="18" height="130" rx="9" fill="#9a6644" />
                  <rect x="48" y="342" width="226" height="56" rx="14" fill="#6e4630" />
                  <rect x="54" y="326" width="214" height="46" rx="18" fill="#f7ede2" />
                  <rect
                    x="68"
                    y="310"
                    width="66"
                    height="26"
                    rx="12"
                    fill="#fffaf0"
                    transform="rotate(-7 101 323)"
                  />
                  <path d="M142 326 Q205 306 264 326 L264 360 Q205 344 142 360 Z" fill="#e87557" />
                  <path
                    d="M150 334 Q205 318 256 334"
                    stroke="#c2553b"
                    strokeWidth="3"
                    fill="none"
                    strokeLinecap="round"
                  />
                  <rect x="56" y="392" width="10" height="18" rx="4" fill="#7a4d34" />
                  <rect x="254" y="392" width="10" height="18" rx="4" fill="#7a4d34" />
                </g>

                {/* Sleeping student */}
                <g data-pose="sleep">
                  <circle cx="116" cy="304" r="19" fill="#f2c39a" />
                  <path
                    d="M99 300 Q100 282 118 282 Q136 282 136 298 Q126 292 116 294 Q106 296 99 300 Z"
                    fill="#2a1c22"
                  />
                  <path
                    d="M108 306 q4 3 8 0"
                    stroke="#2a1c22"
                    strokeWidth="2"
                    fill="none"
                    strokeLinecap="round"
                  />
                  <path
                    d="M112 314 q5 3 10 0"
                    stroke="#c98b6b"
                    strokeWidth="1.5"
                    fill="none"
                    strokeLinecap="round"
                  />
                  <path
                    d="M132 318 q22 -8 40 2"
                    stroke="#fffaf0"
                    strokeWidth="6"
                    fill="none"
                    strokeLinecap="round"
                  />
                </g>

                <g
                  data-zzz
                  fill="#f7ede2"
                  fontFamily="var(--font-fraunces), Georgia, serif"
                  fontWeight="600"
                >
                  <text
                    x="136"
                    y="292"
                    fontSize="14"
                    opacity="0.9"
                    className="animate-zzz"
                    style={{ '--zzz-delay': '0s' } as React.CSSProperties}
                  >
                    Z
                  </text>
                  <text
                    x="148"
                    y="276"
                    fontSize="18"
                    opacity="0.75"
                    className="animate-zzz"
                    style={{ '--zzz-delay': '1.1s' } as React.CSSProperties}
                  >
                    Z
                  </text>
                  <text
                    x="160"
                    y="258"
                    fontSize="23"
                    opacity="0.55"
                    className="animate-zzz"
                    style={{ '--zzz-delay': '2.2s' } as React.CSSProperties}
                  >
                    Z
                  </text>
                </g>

                {/* Nightstand */}
                <g>
                  <rect x="282" y="338" width="60" height="10" rx="5" fill="#9a6644" />
                  <rect x="286" y="348" width="52" height="52" rx="10" fill="#5c3a26" />
                  <circle cx="312" cy="326" r="9" fill="#f7ede2" />
                  <path
                    d="M312 326 L312 320 M312 326 L317 328"
                    stroke="#1d0d07"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </g>

                {/* Chair */}
                <g>
                  <rect x="438" y="318" width="10" height="58" rx="5" fill="#9a6644" />
                  <rect x="438" y="366" width="60" height="12" rx="6" fill="#9a6644" />
                  <rect x="444" y="378" width="8" height="22" rx="3" fill="#7a4d34" />
                  <rect x="486" y="378" width="8" height="22" rx="3" fill="#7a4d34" />
                </g>

                {/* Student sitting up on the bed, yawning */}
                <g data-pose="sit" opacity="0">
                  <path
                    d="M204 346 L198 392"
                    stroke="#6f7ea8"
                    strokeWidth="13"
                    strokeLinecap="round"
                  />
                  <path
                    d="M224 346 L232 392"
                    stroke="#5b698f"
                    strokeWidth="13"
                    strokeLinecap="round"
                  />
                  <ellipse cx="196" cy="398" rx="11" ry="5" fill="#f7ede2" />
                  <ellipse cx="235" cy="398" rx="11" ry="5" fill="#f7ede2" />
                  <path d="M194 298 Q214 286 232 298 L238 346 Q216 356 192 346 Z" fill="#e87557" />
                  <path
                    d="M203 312 Q216 319 229 311"
                    stroke="#c2553b"
                    strokeWidth="3"
                    fill="none"
                    strokeLinecap="round"
                  />
                  <path
                    d="M226 306 Q242 322 236 342"
                    stroke="#f2c39a"
                    strokeWidth="9"
                    fill="none"
                    strokeLinecap="round"
                  />
                  <circle cx="236" cy="344" r="5" fill="#f2c39a" />
                  <circle cx="216" cy="272" r="19" fill="#f2c39a" />
                  <path
                    d="M197 270 Q198 250 216 250 Q236 250 236 268 Q228 260 216 262 Q206 264 197 270 Z"
                    fill="#2a1c22"
                  />
                  <path
                    d="M221 268 q4 -4 8 0"
                    stroke="#2a1c22"
                    strokeWidth="2"
                    fill="none"
                    strokeLinecap="round"
                  />
                  <ellipse cx="229" cy="283" rx="4" ry="5.5" fill="#a85a45" />
                </g>

                {/* Walking student */}
                <g data-pose="walk" opacity="0">
                  <g data-walk>
                    <path
                      data-arm-back
                      d="M-4 -66 L-16 -42"
                      stroke="#e87557"
                      strokeWidth="8"
                      strokeLinecap="round"
                    />
                    <g data-leg-back>
                      <path
                        d="M0 -34 L0 0"
                        stroke="#6f7ea8"
                        strokeWidth="11"
                        strokeLinecap="round"
                      />
                      <ellipse cx="3" cy="1" rx="9" ry="4.5" fill="#f7ede2" />
                    </g>
                    <rect x="-16" y="-80" width="32" height="50" rx="15" fill="#e87557" />
                    <g data-leg-front>
                      <path
                        d="M0 -34 L0 0"
                        stroke="#5b698f"
                        strokeWidth="11"
                        strokeLinecap="round"
                      />
                      <ellipse cx="3" cy="1" rx="9" ry="4.5" fill="#f7ede2" />
                    </g>
                    <circle cx="0" cy="-98" r="18" fill="#f2c39a" />
                    <path
                      d="M-18 -100 Q-16 -118 2 -118 Q18 -118 18 -100 Q10 -108 0 -108 Q-10 -108 -18 -100 Z"
                      fill="#2a1c22"
                    />
                    <circle cx="8" cy="-99" r="2" fill="#2a1c22" />
                    <path
                      d="M7 -91 q5 2 8 -1"
                      stroke="#c98b6b"
                      strokeWidth="1.5"
                      fill="none"
                      strokeLinecap="round"
                    />
                    <path
                      data-arm-front
                      d="M6 -66 L18 -44"
                      stroke="#f2c39a"
                      strokeWidth="8"
                      strokeLinecap="round"
                    />
                  </g>
                </g>

                {/* Student at the desk (back view) */}
                <g data-pose="study" opacity="0">
                  <path
                    d="M456 368 L452 400"
                    stroke="#5b698f"
                    strokeWidth="13"
                    strokeLinecap="round"
                  />
                  <path
                    d="M480 368 L486 400"
                    stroke="#5b698f"
                    strokeWidth="13"
                    strokeLinecap="round"
                  />
                  <rect x="448" y="316" width="44" height="54" rx="18" fill="#e87557" />
                  <path
                    d="M456 330 q14 8 28 0"
                    stroke="#c2553b"
                    strokeWidth="3"
                    fill="none"
                    strokeLinecap="round"
                  />
                  <circle cx="470" cy="298" r="19" fill="#2a1c22" />
                  <path
                    d="M451 298 Q451 278 470 278 Q489 278 489 298 Q470 290 451 298 Z"
                    fill="#3a2630"
                  />
                  <path
                    d="M450 300 Q450 278 470 278 Q490 278 490 300"
                    stroke="#c9a98c"
                    strokeWidth="4"
                    fill="none"
                    strokeLinecap="round"
                  />
                  <rect x="446" y="296" width="7" height="13" rx="3" fill="#c9a98c" />
                  <rect x="487" y="296" width="7" height="13" rx="3" fill="#c9a98c" />
                </g>

                {/* Desk, lamp, laptop */}
                <g>
                  <rect x="386" y="340" width="222" height="12" rx="6" fill="#9a6644" />
                  <rect x="398" y="352" width="10" height="80" rx="4" fill="#7a4d34" />
                  <rect x="590" y="352" width="10" height="80" rx="4" fill="#7a4d34" />
                  <rect x="520" y="352" width="58" height="26" rx="6" fill="#5c3a26" />
                  <rect x="530" y="360" width="38" height="4" rx="2" fill="#8a5a3c" />

                  <rect x="362" y="326" width="34" height="6" rx="2" fill="#e87557" />
                  <rect x="366" y="320" width="28" height="6" rx="2" fill="#8fbf9a" />
                  <rect x="358" y="332" width="40" height="6" rx="2" fill="#e9b26a" />

                  <circle
                    data-lamp-glow
                    cx="578"
                    cy="304"
                    r="54"
                    fill="url(#story-lamp-glow)"
                    opacity="0"
                  />
                  <rect x="562" y="332" width="34" height="7" rx="3" fill="#b79f8e" />
                  <rect x="576" y="300" width="4" height="33" fill="#b79f8e" />
                  <path d="M558 300 L600 300 L592 280 L566 280 Z" fill="#e9b26a" />
                  <ellipse cx="579" cy="300" rx="21" ry="4" fill="#ffd77a" />

                  <rect x="480" y="334" width="76" height="7" rx="3.5" fill="#b79f8e" />
                  <rect x="492" y="336" width="52" height="2" rx="1" fill="#8a6a58" />

                  <circle
                    data-laptop-glow
                    cx="518"
                    cy="322"
                    r="46"
                    fill="url(#story-screen-glow)"
                    opacity="0"
                  />
                  <g transform="translate(518 334)">
                    <g data-laptop-screen opacity="0">
                      <rect x="-32" y="-46" width="64" height="46" rx="5" fill="#3a2a22" />
                      <rect x="-27" y="-41" width="54" height="36" rx="3" fill="#fffdf7" />
                      <text
                        x="-21"
                        y="-31"
                        fontSize="7"
                        fontWeight="600"
                        fill="#1d0d07"
                        fontFamily="var(--font-fraunces), Georgia, serif"
                      >
                        roomi
                      </text>
                      <rect x="-21" y="-27" width="42" height="7" rx="3.5" fill="#e87557" />
                      <rect x="-21" y="-16" width="18" height="6" rx="2" fill="#ead6c4" />
                      <rect x="-1" y="-16" width="22" height="6" rx="2" fill="#ead6c4" />
                    </g>
                  </g>
                </g>

                {/* Unscaled measurement target for the laptop zoom (491,293 54×36). */}
                <rect data-laptop-target x="491" y="293" width="54" height="36" fill="none" />

                {/* Hands resting on the desk */}
                <g data-pose="study" opacity="0">
                  <path
                    d="M452 334 L486 338"
                    stroke="#e87557"
                    strokeWidth="8"
                    strokeLinecap="round"
                  />
                  <path
                    d="M488 334 L506 338"
                    stroke="#e87557"
                    strokeWidth="8"
                    strokeLinecap="round"
                  />
                  <circle cx="488" cy="338" r="4.5" fill="#f2c39a" />
                  <circle cx="508" cy="338" r="4.5" fill="#f2c39a" />
                </g>
              </svg>

              <div
                data-night-overlay
                className="pointer-events-none absolute inset-0 bg-[#1c1b3a] opacity-[0.42] mix-blend-multiply"
              />
              <div
                data-dawn-overlay
                className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_68%_22%,rgba(255,221,166,0.9)_0%,rgba(255,158,122,0.45)_42%,transparent_74%)] opacity-0 mix-blend-screen"
              />
              <div className="pointer-events-none absolute inset-0 rounded-[2rem] shadow-[inset_0_0_90px_rgba(0,0,0,0.35)]" />

              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between p-4 sm:p-5">
                <span className="inline-flex items-center gap-2 rounded-full border border-foreground/15 bg-[#17100d]/70 px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-foreground/85 backdrop-blur">
                  <span className="size-1.5 rounded-full bg-accent" />A Roomi story
                </span>
                <span className="rounded-full border border-foreground/15 bg-[#17100d]/70 px-3 py-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-foreground/75 backdrop-blur">
                  Room 204
                </span>
              </div>
              <p className="pointer-events-none absolute bottom-4 right-5 text-[9px] font-semibold uppercase tracking-[0.22em] text-foreground/60">
                Ramapuram, Chennai
              </p>
            </div>
          </div>
        </div>

        {/* Mobile story notes */}
        <div className="grid gap-3 sm:grid-cols-2 lg:hidden">
          {PHASES.map((phase, index) => (
            <div
              key={phase.kicker}
              className="rounded-2xl border border-foreground/10 bg-surface/80 p-4"
            >
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-accent">
                {phase.kicker}
              </p>
              <h3 className="mt-2 font-display text-xl font-medium leading-tight tracking-[-0.02em]">
                {phase.title}
              </h3>
              <p className="mt-2 text-xs leading-6 text-muted">{phase.body}</p>
              {index === PHASES.length - 1 ? (
                <div className="mt-4">
                  <MagneticLink href="/listings" className="min-h-10 px-5 py-2.5 text-sm">
                    Browse rooms
                  </MagneticLink>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </div>

      {/*
        Desktop zoom handoff: starts as a tiny copy of the laptop screen, grows
        to fill the pinned viewport, and shows the real featured section so the
        site continues seamlessly when the pin releases.
      */}
      <div
        data-zoom-overlay
        inert
        aria-hidden
        className="pointer-events-none invisible absolute inset-0 z-20 opacity-0"
      >
        <div className="relative flex h-full flex-col overflow-hidden bg-[#17100d]">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(ellipse_at_top,rgba(232,117,87,0.18),transparent_65%)]"
          />
          <div className="relative mx-auto flex w-full max-w-[1160px] flex-1 flex-col justify-start px-5 pb-8 pt-20 sm:px-8 sm:pt-28">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="inline-flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
                  <Sparkles className="size-3.5" aria-hidden />
                  Live rooms
                </p>
                <p className="mt-3 max-w-xl font-display text-4xl font-medium leading-[1.05] tracking-[-0.035em] sm:text-5xl">
                  Rooms that are <em className="italic text-accent">ready for you.</em>
                </p>
                <p className="mt-3 max-w-lg text-sm leading-7 text-muted">
                  A few approved rooms live around campus right now. Real rent, a real distance from
                  campus and a direct line to the owner.
                </p>
              </div>
              <span className="inline-flex min-h-11 items-center gap-2 rounded-full border border-foreground/25 bg-transparent px-5 py-2.5 text-sm font-semibold text-foreground">
                Browse all rooms
                <ArrowRight className="size-4" aria-hidden />
              </span>
            </div>

            {featured.length > 0 ? (
              <div className="mt-7 grid grid-cols-3 gap-4">
                {featured.map((listing) => {
                  const photoUrl = listingPhotoUrl(listing.photoPath)
                  const ratingLabel =
                    listing.rating !== null && listing.reviewCount > 0
                      ? listing.rating.toFixed(1)
                      : null
                  return (
                    <div
                      key={listing.id}
                      className="rounded-[1.5rem] border border-foreground/10 bg-surface p-2.5 shadow-[0_18px_50px_-34px_rgba(0,0,0,0.8)]"
                    >
                      <div className="relative aspect-[16/9] overflow-hidden rounded-[1.1rem] bg-surface-raised">
                        {photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={photoUrl}
                            alt=""
                            className="absolute inset-0 size-full object-cover"
                          />
                        ) : (
                          <ListingArt
                            variant={artForId(listing.id)}
                            className="absolute inset-0 h-full w-full"
                          />
                        )}
                        <span className="absolute bottom-2 left-2 rounded-full border border-foreground/15 bg-[#17100d]/85 px-2.5 py-1 text-[10px] font-semibold text-foreground backdrop-blur">
                          {formatRent(listing.monthlyRent)}{' '}
                          <span className="font-normal text-muted">/ month</span>
                        </span>
                      </div>
                      <div className="px-1 pb-0.5 pt-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate font-display text-base font-medium leading-tight">
                            {listing.title}
                          </p>
                          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-foreground/5 px-2 py-0.5 text-[10px] font-semibold">
                            {ratingLabel ? (
                              <>
                                <Star className="size-3 fill-accent text-accent" aria-hidden />
                                {ratingLabel}
                              </>
                            ) : (
                              'New'
                            )}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-[11px] text-muted">
                          {listing.area}
                          {listing.distanceKm !== null
                            ? ` · ${listing.distanceKm.toFixed(1)} km from campus`
                            : ''}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="mt-7 rounded-[1.5rem] border border-dashed border-foreground/20 bg-surface/60 p-8 text-center text-sm text-muted">
                No live rooms to preview yet. Open the browse page to see new listings as they go
                live.
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
