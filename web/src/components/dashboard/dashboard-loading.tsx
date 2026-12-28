export function DashboardLoading({ label = 'Loading your workspace…' }: { label?: string }) {
  return (
    <div className="mx-auto w-full max-w-[1160px] px-4 py-10 sm:px-8">
      <div role="status" aria-live="polite" className="sr-only">
        {label}
      </div>
      <div aria-hidden className="animate-pulse">
        <div className="h-3 w-36 rounded-full bg-foreground/10" />
        <div className="mt-4 h-12 w-3/4 max-w-2xl rounded-2xl bg-foreground/10" />
        <div className="mt-4 h-4 w-full max-w-lg rounded-full bg-foreground/[0.07]" />
        <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="h-32 rounded-[1.5rem] border border-foreground/10 bg-surface/70"
            />
          ))}
        </div>
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 2 }).map((_, index) => (
            <div
              key={index}
              className="h-64 rounded-[1.75rem] border border-foreground/10 bg-surface/70"
            />
          ))}
        </div>
      </div>
    </div>
  )
}
