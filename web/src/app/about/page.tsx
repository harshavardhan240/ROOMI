import type { Metadata } from 'next'
import {
  Compass,
  GraduationCap,
  HeartHandshake,
  MapPin,
  MessagesSquare,
  Route,
  ShieldCheck,
  Sparkles,
  Sunrise,
} from 'lucide-react'

import { ListingArt } from '@/components/listings/listing-art'
import { MagneticLink } from '@/components/ui/magnetic-link'
import { siteConfig } from '@/config/site'

export const metadata: Metadata = {
  title: 'About',
  description: `Why Roomi exists: verified student rooms around ${siteConfig.primaryCollege.name}, with real distances and direct owner contact.`,
}

const VALUES = [
  {
    icon: ShieldCheck,
    title: 'Verified before visible',
    body: 'Every room is reviewed before it appears. If a place is not real, it does not get a card.',
  },
  {
    icon: Route,
    title: 'Distance you can trust',
    body: 'Real walking and riding distances from campus — not a vague “near SRM” badge.',
  },
  {
    icon: HeartHandshake,
    title: 'Owners, not brokers',
    body: 'No middlemen, no surprise commissions. You talk to the person who holds the keys.',
  },
  {
    icon: GraduationCap,
    title: 'Free for students',
    body: 'Roomi is built for students first. Searching, comparing and reaching owners costs nothing.',
  },
] as const

const STEPS = [
  {
    number: '01',
    icon: Compass,
    title: 'Scout',
    body: 'Tell us your budget, how far you are willing to travel and whether you want a single room, a shared PG or a studio.',
  },
  {
    number: '02',
    icon: Sparkles,
    title: 'Compare',
    body: 'See every room with real photos, amenities, distances and a clear monthly rent — all in one place.',
  },
  {
    number: '03',
    icon: MessagesSquare,
    title: 'Connect',
    body: 'Sign in, save the places you like and reach the owner directly. No broker in the middle.',
  },
] as const

const KICKER = 'text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent'

export default function AboutPage() {
  const college = siteConfig.primaryCollege

  return (
    <div className="relative overflow-hidden pb-20 pt-28 sm:pt-36">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[32rem] bg-[radial-gradient(ellipse_at_20%_0%,rgba(232,117,87,0.16),transparent_58%)]"
      />

      <div className="relative mx-auto w-full max-w-[1160px] px-5 sm:px-8">
        <header className="grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div>
            <p className={KICKER}>
              <span className="inline-flex items-center gap-1.5">
                <Sunrise className="size-3.5" aria-hidden />
                About Roomi
              </span>
            </p>
            <h1 className="mt-5 text-balance font-display text-[clamp(2.8rem,7vw,5rem)] font-medium leading-[0.95] tracking-[-0.045em]">
              Built for the walk between <em className="italic text-accent">home</em> and{' '}
              <em className="italic text-accent-strong">campus.</em>
            </h1>
            <p className="mt-6 max-w-xl text-sm leading-7 text-muted sm:text-[15px]">
              Roomi is a student-housing guide for {college.shortName}. We started with one simple
              question: why is finding a room near college so much harder than it should be?
            </p>
            <p className="mt-4 max-w-xl text-sm leading-7 text-muted sm:text-[15px]">
              So we are building a small, verified map of the streets around campus — with real
              distances, honest prices and owners you can actually reach.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <MagneticLink href="/listings">Browse rooms</MagneticLink>
              <a
                href={`mailto:${siteConfig.supportEmail}`}
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-foreground/25 px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:border-accent hover:text-accent-strong"
              >
                Say hello
              </a>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md pb-8">
            <div className="rotate-2 rounded-[2rem] border border-foreground/10 bg-surface p-3 shadow-[0_40px_100px_-40px_rgba(0,0,0,0.85)]">
              <div className="aspect-[4/3] overflow-hidden rounded-[1.5rem]">
                <ListingArt variant="dawn" className="h-full w-full" />
              </div>
            </div>
            <div className="absolute -bottom-2 left-0 flex -rotate-2 items-center gap-3 rounded-full border border-foreground/15 bg-surface/95 px-4 py-3 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.8)] backdrop-blur sm:left-4">
              <span className="grid size-10 place-items-center rounded-full bg-accent/15 text-accent">
                <MapPin className="size-5" aria-hidden />
              </span>
              <div>
                <p className="font-display text-sm font-medium leading-tight">Launching at</p>
                <p className="text-xs text-muted">
                  {college.shortName} · {college.city}
                </p>
              </div>
            </div>
          </div>
        </header>

        <section
          aria-labelledby="story-heading"
          className="mt-24 grid gap-10 border-t border-foreground/10 pt-16 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16"
        >
          <div>
            <p className={KICKER}>Why Roomi exists</p>
            <h2
              id="story-heading"
              className="mt-3 max-w-sm text-balance font-display text-[clamp(2rem,3.6vw,2.9rem)] font-medium leading-[1.05] tracking-[-0.035em]"
            >
              A small, honest map of campus housing.
            </h2>
          </div>
          <div className="space-y-5 text-sm leading-8 text-muted sm:text-[15px]">
            <p>
              Every semester, thousands of students arrive in a new city with a suitcase, a joining
              letter and a week to find a room. The options are scattered across group chats,
              notice boards and listings that all claim to be “walking distance”.
            </p>
            <p>
              Roomi puts those options on one map. Each room shows its real distance from{' '}
              {college.shortName}, a clear monthly rent, the amenities that actually matter and
              photos that belong to the place you are looking at.
            </p>
            <blockquote className="rounded-[1.5rem] border border-accent/35 bg-accent/10 px-5 py-4 font-display text-lg font-medium italic leading-snug text-foreground">
              “Finding a room should feel like the start of something, not a week of guesswork.”
            </blockquote>
          </div>
        </section>

        <section aria-labelledby="values-heading" className="mt-20">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <p className={KICKER}>What we stand for</p>
              <h2
                id="values-heading"
                className="mt-3 max-w-lg text-balance font-display text-[clamp(2rem,3.6vw,2.9rem)] font-medium leading-[1.05] tracking-[-0.035em]"
              >
                Four rules we do not <em className="italic text-accent">bend.</em>
              </h2>
            </div>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2">
            {VALUES.map((value) => {
              const Icon = value.icon
              return (
                <article
                  key={value.title}
                  className="rounded-[1.75rem] border border-foreground/10 bg-surface p-6 shadow-[0_18px_50px_-38px_rgba(0,0,0,0.8)] transition-colors hover:border-accent/60 sm:p-7"
                >
                  <span className="grid size-11 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-5 font-display text-xl font-medium leading-tight tracking-[-0.02em] sm:text-2xl">
                    {value.title}
                  </h3>
                  <p className="mt-2 text-sm leading-7 text-muted">{value.body}</p>
                </article>
              )
            })}
          </div>
        </section>

        <section
          aria-labelledby="how-heading"
          className="mt-20 rounded-[2.5rem] border border-foreground/10 bg-surface/60 p-6 sm:p-10"
        >
          <div className="max-w-xl">
            <p className={KICKER}>How Roomi works</p>
            <h2
              id="how-heading"
              className="mt-3 text-balance font-display text-[clamp(2rem,3.6vw,2.9rem)] font-medium leading-[1.05] tracking-[-0.035em]"
            >
              Three steps, one good night’s <em className="italic text-accent">sleep.</em>
            </h2>
          </div>

          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {STEPS.map((step) => {
              const Icon = step.icon
              return (
                <li
                  key={step.number}
                  className="relative rounded-[1.75rem] border border-foreground/10 bg-background/60 p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="grid size-11 place-items-center rounded-full bg-accent/15 text-accent">
                      <Icon className="size-5" aria-hidden />
                    </span>
                    <span className="font-display text-sm font-medium tracking-[0.2em] text-muted/70">
                      {step.number}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm leading-7 text-muted">{step.body}</p>
                </li>
              )
            })}
          </ol>
        </section>

        <section
          aria-labelledby="campus-heading"
          className="mt-20 grid gap-8 rounded-[2.5rem] border border-foreground/10 bg-[radial-gradient(ellipse_at_20%_0%,rgba(232,117,87,0.2)_0%,#211712_52%,#17100d_100%)] p-6 sm:p-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-center"
        >
          <div>
            <p className={KICKER}>Where we are starting</p>
            <h2
              id="campus-heading"
              className="mt-3 max-w-xl text-balance font-display text-[clamp(2rem,3.6vw,2.9rem)] font-medium leading-[1.05] tracking-[-0.035em]"
            >
              One campus, done <em className="italic text-accent">properly.</em>
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-muted sm:text-[15px]">
              Roomi launches at {college.name}. We would rather cover the streets around one campus
              honestly than list every room in the city. More campuses will follow — one at a time.
            </p>
            <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-foreground/10 bg-background/50 px-3.5 py-1.5 text-xs text-muted">
              <MapPin className="size-3.5 text-accent" aria-hidden />
              {college.city}, {college.state}
            </p>
          </div>

          <dl className="grid grid-cols-3 gap-3 lg:grid-cols-1">
            {[
              ['12', 'demo rooms'],
              ['6', 'neighbourhoods'],
              ['1', 'launch campus'],
            ].map(([value, label]) => (
              <div
                key={label}
                className="rounded-2xl border border-foreground/10 bg-background/50 px-4 py-4 text-center lg:flex lg:items-baseline lg:justify-between lg:text-left"
              >
                <dt className="order-2 text-[11px] uppercase tracking-[0.16em] text-muted lg:order-1">
                  {label}
                </dt>
                <dd className="font-display text-3xl font-medium text-accent lg:order-2">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mt-20 text-center">
          <p className={KICKER}>Ready when you are</p>
          <h2 className="mx-auto mt-3 max-w-2xl text-balance font-display text-[clamp(2.2rem,5vw,3.6rem)] font-medium leading-[1.02] tracking-[-0.04em]">
            Find your room. Live your <em className="italic text-accent">dream.</em>
          </h2>
          <p className="mx-auto mt-4 max-w-md text-sm leading-7 text-muted">
            Start with the demo rooms around {college.shortName}. Real listings are on the way.
          </p>
          <div className="mt-7 flex justify-center">
            <MagneticLink href="/listings">Explore rooms</MagneticLink>
          </div>
        </section>
      </div>
    </div>
  )
}
