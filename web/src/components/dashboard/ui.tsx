import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

export type Tone = 'neutral' | 'accent' | 'warning' | 'success' | 'danger'

const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'border-foreground/15 bg-background/50 text-muted',
  accent: 'border-accent/35 bg-accent/10 text-accent-strong',
  warning: 'border-warning/35 bg-warning/10 text-warning',
  success: 'border-success/35 bg-success/10 text-success',
  danger: 'border-danger/35 bg-danger/10 text-danger',
}

export function Pill({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: Tone
  children: ReactNode
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

export function DashboardPageHeader({
  kicker,
  title,
  description,
  actions,
}: {
  kicker: string
  title: ReactNode
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
      <div className="max-w-3xl">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-accent">
          {kicker}
        </p>
        <h1 className="mt-4 text-balance font-display text-[clamp(2.25rem,5.5vw,3.8rem)] font-medium leading-[0.98] tracking-[-0.04em]">
          {title}
        </h1>
        {description ? (
          <p className="mt-4 max-w-2xl text-sm leading-7 text-muted sm:text-[15px]">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
    </header>
  )
}

export function Panel({
  children,
  className,
  as: Tag = 'section',
}: {
  children: ReactNode
  className?: string
  as?: 'section' | 'div' | 'article'
}) {
  return (
    <Tag
      className={cn(
        'rounded-[1.75rem] border border-foreground/10 bg-surface/85 p-5 shadow-[0_28px_70px_-52px_rgba(0,0,0,0.9)] sm:p-6',
        className,
      )}
    >
      {children}
    </Tag>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-[1.75rem] border border-dashed border-foreground/20 bg-background/35 px-5 py-10 text-center sm:px-8">
      {icon ? (
        <span className="mx-auto grid size-12 place-items-center rounded-full border border-accent/30 bg-accent/10 text-accent">
          {icon}
        </span>
      ) : null}
      <h2 className="mt-4 font-display text-2xl font-medium leading-tight tracking-[-0.02em]">
        {title}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">{description}</p>
      {action ? <div className="mt-6 flex flex-wrap justify-center gap-3">{action}</div> : null}
    </div>
  )
}

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'accent',
}: {
  label: string
  value: ReactNode
  hint?: string
  icon?: ReactNode
  tone?: Tone
}) {
  return (
    <div className="rounded-[1.5rem] border border-foreground/10 bg-background/45 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-muted">
          {label}
        </p>
        {icon ? (
          <span
            className={cn(
              'grid size-9 shrink-0 place-items-center rounded-full border',
              TONE_CLASSES[tone],
            )}
          >
            {icon}
          </span>
        ) : null}
      </div>
      <p className="mt-3 font-display text-3xl font-medium leading-none tracking-[-0.03em] text-foreground">
        {value}
      </p>
      {hint ? <p className="mt-2 text-xs leading-5 text-muted">{hint}</p> : null}
    </div>
  )
}

const BUTTON_VARIANTS = {
  primary:
    'border-accent bg-accent text-accent-foreground hover:bg-dawn',
  secondary:
    'border-foreground/25 bg-transparent text-foreground hover:border-accent hover:text-accent-strong',
  ghost:
    'border-foreground/12 bg-background/40 text-muted hover:border-foreground/30 hover:text-foreground',
  danger:
    'border-danger/35 bg-danger/10 text-danger hover:border-danger hover:bg-danger/15',
} as const

export type ButtonVariant = keyof typeof BUTTON_VARIANTS

export const buttonClass = (variant: ButtonVariant = 'primary', className?: string) =>
  cn(
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
    BUTTON_VARIANTS[variant],
    className,
  )

export function ActionLink({
  href,
  children,
  variant = 'primary',
  className,
}: {
  href: string
  children: ReactNode
  variant?: ButtonVariant
  className?: string
}) {
  return (
    <Link href={href} className={buttonClass(variant, className)}>
      {children}
    </Link>
  )
}

export function SectionError({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm leading-6 text-danger"
    >
      {children}
    </div>
  )
}

export function ExternalHint({ children }: { children: ReactNode }) {
  return (
    <p className="inline-flex items-center gap-1 text-[11px] text-muted">
      {children}
      <ArrowUpRight className="size-3" aria-hidden />
    </p>
  )
}
