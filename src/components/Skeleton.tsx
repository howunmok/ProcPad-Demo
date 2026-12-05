/** Base shimmering placeholder block. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

/** Placeholder for the compact template/list rows. */
export function SkeletonRows({ rows = 6 }: { rows?: number }) {
  return (
    <div className="surface divide-y divide-slate-100 overflow-hidden">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 px-4 py-3">
          <Skeleton className="h-4 w-4 rounded" />
          <Skeleton className="h-5 w-20 rounded-md" />
          <Skeleton className="h-4 flex-1 max-w-[18rem]" />
          <Skeleton className="ml-auto h-7 w-16 rounded-lg" />
        </div>
      ))}
    </div>
  );
}

/** Placeholder grid for card layouts (notes, guidelines). */
export function SkeletonCards({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="surface space-y-3 p-4">
          <div className="flex items-center gap-2">
            <Skeleton className="h-5 w-16 rounded-md" />
            <Skeleton className="h-4 w-24" />
          </div>
          <Skeleton className="h-4 w-3/4" />
          <div className="space-y-2">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-11/12" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Placeholder columns for the Kanban board. */
export function SkeletonBoard({ columns = 4 }: { columns?: number }) {
  return (
    <div className="flex items-start gap-3">
      {Array.from({ length: columns }).map((_, i) => (
        <div
          key={i}
          className="min-w-[13rem] flex-1 basis-0 rounded-xl border border-slate-200/80 bg-white/60 p-2.5"
        >
          <div className="mb-3 flex items-center gap-2 px-1">
            <Skeleton className="h-2.5 w-2.5 rounded-full" />
            <Skeleton className="h-4 w-24" />
          </div>
          <div className="space-y-2">
            {Array.from({ length: 3 - (i % 2) }).map((__, j) => (
              <div key={j} className="space-y-2 rounded-lg bg-white p-3 shadow-sm">
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-4 w-14 rounded-md" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Placeholder rows for the contacts table. */
export function SkeletonTable({ rows = 6 }: { rows?: number }) {
  return (
    <div className="surface overflow-hidden">
      <div className="border-b border-slate-200 bg-slate-50 px-4 py-3">
        <Skeleton className="h-3 w-32" />
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3.5">
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-48" />
            <Skeleton className="ml-auto h-4 w-24" />
          </div>
        ))}
      </div>
    </div>
  );
}
