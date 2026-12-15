/** Fallbacks shown in the static shell while per-request data streams in. */

export function CardSkeleton() {
  return (
    <div aria-hidden="true">
      <div className="aspect-[9/16] animate-pulse rounded-2xl bg-ink/10" />
      <div className="mt-3 h-3 w-1/2 animate-pulse rounded bg-ink/10" />
      <div className="mt-2 h-4 w-4/5 animate-pulse rounded bg-ink/10" />
    </div>
  );
}

export function GridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div role="status" aria-label="Loading">
      <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-3 sm:gap-x-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
        {Array.from({ length: count }, (_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <div role="status" aria-label="Loading today's Short" className="grid items-start gap-8 lg:grid-cols-[400px_1fr] lg:gap-14">
      <div className="mx-auto aspect-[9/16] w-full max-w-[420px] animate-pulse rounded-[1.75rem] bg-ink/10 lg:max-w-[400px]" />
      <div className="space-y-4 lg:pt-8">
        <div className="h-3 w-32 animate-pulse rounded bg-ink/10" />
        <div className="h-9 w-4/5 animate-pulse rounded bg-ink/10" />
        <div className="h-4 w-full animate-pulse rounded bg-ink/10" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-ink/10" />
      </div>
    </div>
  );
}
