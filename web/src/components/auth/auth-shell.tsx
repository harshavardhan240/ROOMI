import type { ReactNode } from 'react'
import { CheckCircle2 } from 'lucide-react'

import { siteConfig } from '@/config/site'

const DEFAULT_HIGHLIGHTS = [
  `Verified rooms around ${siteConfig.primaryCollege.shortName}`,
  'Talk to owners directly — no brokers',
  'Free for students, always',
]

export function AuthShell({
  kicker,
  title,
  description,
  highlights = DEFAULT_HIGHLIGHTS,
  children,
  footer,
}: {
  kicker: string
  title: ReactNode
  description: ReactNode
  highlights?: ReadonlyArray<string>
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="relative overflow-hidden pb-20 pt-28 sm:pt-36">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[32rem] bg-[radial-gradient(ellipse_at_18%_0%,rgba(232,117,87,0.18),transparent_58%)]"
      />

      <div className="relative mx-auto grid w-full max-w-[1160px] gap-10 px-5 sm:px-8 lg:grid-cols-[0.95fr_1.05fr] lg:items-start lg:gap-14">
        <div className="max-w-lg lg:pt-4">
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
            {kicker}
          </p>
          <h1 className="mt-5 text-balance font-display text-[clamp(2.6rem,6vw,4.2rem)] font-medium leading-[0.98] tracking-[-0.04em]">
            {title}
          </h1>
          <div className="mt-5 max-w-md text-sm leading-7 text-muted sm:text-[15px]">
            {description}
          </div>

          <ul className="mt-8 space-y-3">
            {highlights.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-sm text-foreground/85">
                <CheckCircle2 className="mt-1 size-4 shrink-0 text-accent" aria-hidden />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <p className="mt-10 hidden font-display text-sm font-medium italic text-muted/80 lg:block">
            {siteConfig.name} · {siteConfig.primaryCollege.shortName}, {siteConfig.primaryCollege.city}
          </p>
        </div>

        <div className="rounded-[2rem] border border-foreground/10 bg-surface/85 p-5 shadow-[0_40px_100px_-48px_rgba(0,0,0,0.9)] backdrop-blur sm:p-8">
          {children}
          {footer ? (
            <div className="mt-6 border-t border-foreground/10 pt-5 text-sm text-muted">
              {footer}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
