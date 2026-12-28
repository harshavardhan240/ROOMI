export default function OnboardingLoading() {
  return (
    <div className="relative overflow-hidden pb-20 pt-28 sm:pt-36">
      <div className="mx-auto w-full max-w-[860px] px-5 sm:px-8">
        <div role="status" aria-live="polite" className="sr-only">
          Loading your profile setup…
        </div>
        <div aria-hidden className="max-w-2xl animate-pulse">
          <div className="h-3 w-40 rounded-full bg-foreground/10" />
          <div className="mt-5 h-12 w-3/4 rounded-2xl bg-foreground/10" />
          <div className="mt-4 h-4 w-full max-w-lg rounded-full bg-foreground/[0.07]" />
          <div className="mt-2 h-4 w-2/3 max-w-md rounded-full bg-foreground/[0.07]" />
        </div>
        <div
          aria-hidden
          className="mt-8 animate-pulse rounded-[2rem] border border-foreground/10 bg-surface/70 p-5 sm:p-8"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <div className="h-3 w-20 rounded-full bg-foreground/10" />
              <div className="mt-3 h-12 w-full rounded-full bg-foreground/[0.07]" />
            </div>
            <div>
              <div className="h-3 w-24 rounded-full bg-foreground/10" />
              <div className="mt-3 h-12 w-full rounded-full bg-foreground/[0.07]" />
            </div>
          </div>
          <div className="mt-5">
            <div className="h-3 w-16 rounded-full bg-foreground/10" />
            <div className="mt-3 h-12 w-full rounded-full bg-foreground/[0.07]" />
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div>
              <div className="h-3 w-24 rounded-full bg-foreground/10" />
              <div className="mt-3 h-12 w-full rounded-full bg-foreground/[0.07]" />
            </div>
            <div>
              <div className="h-3 w-28 rounded-full bg-foreground/10" />
              <div className="mt-3 h-12 w-full rounded-full bg-foreground/[0.07]" />
            </div>
          </div>
          <div className="mt-8 flex justify-end border-t border-foreground/10 pt-5">
            <div className="h-12 w-40 rounded-full bg-foreground/10" />
          </div>
        </div>
      </div>
    </div>
  )
}
