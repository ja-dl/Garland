export function CardSkeleton() {
  return (
    <div aria-hidden>
      <div className="aspect-[2/3] animate-pulse rounded-lg bg-zinc-800/80" />
      <div className="mt-2 h-4 w-3/4 animate-pulse rounded bg-zinc-800/80" />
      <div className="mt-1 h-3 w-1/3 animate-pulse rounded bg-zinc-800/60" />
    </div>
  );
}

export function RowSkeleton({ title }: { title: string }) {
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <div className="flex gap-4 overflow-hidden">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="w-36 shrink-0 sm:w-40">
            <CardSkeleton />
          </div>
        ))}
      </div>
    </section>
  );
}

export const GRID_CLASSES =
  "grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";

export function GridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className={GRID_CLASSES}>
      {Array.from({ length: count }, (_, i) => (
        <CardSkeleton key={i} />
      ))}
    </div>
  );
}
