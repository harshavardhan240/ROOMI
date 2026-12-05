import Link from 'next/link'
import type { Metadata } from 'next'

import { siteConfig } from '@/config/site'

export const metadata: Metadata = {
  title: `${siteConfig.name} — Student housing around ${siteConfig.primaryCollege.shortName}`,
  description: siteConfig.description,
}

const promises = [
  {
    number: '01',
    title: 'Verified before visible',
    body: 'Every room is reviewed before it appears here, so you are not chasing listings that do not exist.',
  },
  {
    number: '02',
    title: 'Distance, not guesswork',
    body: 'See how far a place really is from campus and what the walk or ride looks like.',
  },
  {
    number: '03',
    title: 'Straight to the owner',
    body: 'Sign in to see contact details and start a conversation. No brokers in the middle.',
  },
] as const

export default function HomePage() {
  const year = new Date().getFullYear()

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-[radial-gradient(ellipse_at_top,var(--glow),transparent_65%)]"
      />

      <a
        href="#main"
        className="sr-only rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-foreground focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50"
      >
        Skip to content
      </a>

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-6 sm:px-8">
        <Link href="/" className="inline-flex items-center gap-3 rounded-lg">
          <span className="grid size-9 place-items-center rounded-xl bg-accent font-display text-base font-bold text-accent-foreground">
            R
          </span>
          <span className="font-display text-xl font-semibold tracking-tight">
            {siteConfig.name}
          </span>
        </Link>

        <p className="hidden text-sm text-muted sm:block">
          {siteConfig.primaryCollege.city} · {siteConfig.primaryCollege.state}
        </p>

        <a
          href={`mailto:${siteConfig.supportEmail}`}
          className="rounded-full border border-border bg-surface/70 px-4 py-2 text-sm font-medium transition-colors hover:border-accent/60 hover:text-accent"
        >
          Get in touch
        </a>
      </header>

      <main id="main" className="relative z-10 mx-auto w-full max-w-6xl flex-1 px-5 sm:px-8">
        <section className="grid gap-14 pb-20 pt-12 lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-12 lg:pb-24 lg:pt-20">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-border bg-surface/70 px-3 py-1 text-xs font-medium text-muted">
              <span aria-hidden className="size-1.5 rounded-full bg-accent" />
              Early build · {siteConfig.primaryCollege.shortName}
            </p>

            <h1 className="mt-6 max-w-2xl text-balance font-display text-5xl font-semibold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              Find a room before <span className="text-accent">your semester</span> starts.
            </h1>

            <p className="mt-6 max-w-xl text-base leading-7 text-muted sm:text-lg sm:leading-8">
              PGs, rooms and flats around campus — with real photos, clear prices and owners you can
              actually reach. Built for students, not brokers.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href={`mailto:${siteConfig.supportEmail}`}
                className="inline-flex min-h-11 items-center rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-foreground transition-transform hover:-translate-y-0.5"
              >
                Tell us what you need
              </a>
              <a
                href="#coming"
                className="inline-flex min-h-11 items-center rounded-full border border-border px-6 py-3 text-sm font-semibold text-foreground transition-colors hover:border-accent/60 hover:text-accent"
              >
                See what’s coming
              </a>
            </div>

            <p className="mt-4 text-xs text-muted">Free for students. Always.</p>
          </div>

          <aside aria-label="What Roomi will offer" className="relative mx-auto w-full max-w-md">
            <div
              aria-hidden
              className="absolute -left-3 top-5 h-full w-full rounded-[2rem] border border-border/60"
            />
            <div className="relative overflow-hidden rounded-[2rem] border border-border bg-surface p-6 shadow-2xl shadow-black/20 sm:p-8">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">
                  Campus board
                </span>
                <span className="rounded-full bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent">
                  In progress
                </span>
              </div>

              <dl className="divide-y divide-border">
                <div className="py-5">
                  <dt className="font-display text-lg font-medium">Verified owners</dt>
                  <dd className="mt-1.5 text-sm leading-6 text-muted">
                    Listings are checked before they go live, and owners are accountable for what
                    they post.
                  </dd>
                </div>
                <div className="py-5">
                  <dt className="font-display text-lg font-medium">Distance first</dt>
                  <dd className="mt-1.5 text-sm leading-6 text-muted">
                    Every room shows its real distance from {siteConfig.primaryCollege.shortName},
                    not a vague “near campus”.
                  </dd>
                </div>
                <div className="py-5">
                  <dt className="font-display text-lg font-medium">No phone scraping</dt>
                  <dd className="mt-1.5 text-sm leading-6 text-muted">
                    Contact details stay hidden until you sign in, and every enquiry is tracked.
                  </dd>
                </div>
              </dl>

              <div className="rounded-xl border border-border bg-surface-raised p-4">
                <p className="font-display text-base font-medium">
                  Built by a student, for students.
                </p>
                <p className="mt-1.5 text-sm leading-6 text-muted">
                  Roomi starts around {siteConfig.primaryCollege.name} and will grow one campus at a
                  time.
                </p>
              </div>
            </div>
          </aside>
        </section>

        <section
          id="coming"
          aria-labelledby="coming-heading"
          className="border-t border-border py-16 sm:py-20"
        >
          <div className="grid gap-10 lg:grid-cols-[0.7fr_1.3fr] lg:gap-16">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
                Why Roomi
              </p>
              <h2
                id="coming-heading"
                className="mt-3 max-w-sm text-balance font-display text-3xl font-semibold tracking-tight sm:text-4xl"
              >
                Built around how students actually move.
              </h2>
            </div>

            <ol className="divide-y divide-border border-y border-border">
              {promises.map((item) => (
                <li key={item.number} className="grid grid-cols-[auto_1fr] gap-5 py-6 sm:gap-8">
                  <span aria-hidden className="font-display text-sm font-medium text-accent/80">
                    {item.number}
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-medium">{item.title}</h3>
                    <p className="mt-1.5 max-w-xl text-sm leading-6 text-muted">{item.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-5 py-8 text-sm text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>
            © {year} {siteConfig.name}. Student housing for {siteConfig.primaryCollege.city}.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <span>Free for students</span>
            <a
              href={`mailto:${siteConfig.supportEmail}`}
              className="transition-colors hover:text-accent"
            >
              {siteConfig.supportEmail}
            </a>
          </div>
        </div>
      </footer>
    </div>
  )
}
