import { AlertCircle, CheckCircle2, Info } from 'lucide-react'

import { cn } from '@/lib/cn'

export function FormMessage({
  tone = 'error',
  children,
  className,
}: {
  tone?: 'error' | 'success' | 'info'
  children: React.ReactNode
  className?: string
}) {
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'info' ? Info : AlertCircle
  const toneClass =
    tone === 'success'
      ? 'border-success/30 bg-success/10 text-success'
      : tone === 'info'
        ? 'border-foreground/15 bg-foreground/[0.04] text-muted'
        : 'border-danger/35 bg-danger/10 text-danger'

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm leading-6',
        toneClass,
        className,
      )}
    >
      <Icon className="mt-1 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  )
}
