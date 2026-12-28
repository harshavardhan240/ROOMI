import Link from 'next/link'
import { MapPin } from 'lucide-react'

import { BrandMark } from '@/components/brand/brand-mark'
import { siteConfig } from '@/config/site'

export function SiteFooter() {
  const year = new Date().getFullYear()

  return (
    <footer className="relative border-t border-foreground/10 bg-[#130d0a]">
      <div className="mx-auto w-full max-w-[1160px] px-5 py-12 sm:px-8 sm:py-16">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
          <div>
            <Link href="/" className="inline-flex rounded-md" aria-label="Roomi home">
              <BrandMark />
            </Link>
            <p className="mt-4 max-w-xs text-sm leading-6 text-muted">
              {siteConfig.tagline} Verified student rooms around {siteConfig.primaryCollege.shortName},
              with real distances and direct owner contact.
            </p>
            <p className="mt-5 inline-flex items-center gap-2 rounded-full border border-foreground/10 bg-surface/60 px-3 py-1.5 text-xs text-muted">
              <MapPin className="size-3.5 text-accent" aria-hidden />
              {siteConfig.primaryCollege.city}, {siteConfig.primaryCollege.state}
            </p>
          </div>

          <nav aria-label="Footer navigation">
            <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-muted">
              Explore
            </h2>
            <ul className="mt-4 space-y-3 text-sm">
              <li>
                <Link href="/" className="text-foreground/85 transition-colors hover:text-accent-strong">
                  Home
                </Link>
              </li>
              <li>
                <Link
                  href="/listings"
                  className="text-foreground/85 transition-colors hover:text-accent-strong"
                >
                  Browse rooms
                </Link>
              </li>
              <li>
                <Link
                  href="/about"
                  className="text-foreground/85 transition-colors hover:text-accent-strong"
                >
                  About Roomi
                </Link>
              </li>
              <li>
                <Link
                  href="/login"
                  className="text-foreground/85 transition-colors hover:text-accent-strong"
                >
                  Sign in
                </Link>
              </li>
            </ul>
          </nav>

          <div>
            <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-muted">
              Around campus
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-muted">
              <li>Ramapuram</li>
              <li>Mugalivakkam · Manapakkam</li>
              <li>Porur · Virugambakkam</li>
              <li className="pt-2">
                <a
                  href={`mailto:${siteConfig.supportEmail}`}
                  className="text-foreground/85 transition-colors hover:text-accent-strong"
                >
                  {siteConfig.supportEmail}
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-foreground/10 pt-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {siteConfig.name}. Built by a student, for students.
          </p>
          <p className="inline-flex items-center gap-2">
            <span className="size-1.5 rounded-full bg-accent" aria-hidden />
            A quieter way to find a room near campus.
          </p>
          <p>Every listing is reviewed before it goes live</p>
        </div>
      </div>
    </footer>
  )
}
