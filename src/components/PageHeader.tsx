import type { ReactNode } from "react";

interface PageHeaderProps {
  /** Section icon, shown in a branded tile. */
  icon: ReactNode;
  title: string;
  description: string;
  /** Optional item count shown next to the title. */
  count?: number;
  countLabel?: string;
  /** Buttons shown on the right (e.g. "New template"). */
  actions?: ReactNode;
}

/** Consistent page title block used across every section. */
export function PageHeader({
  icon,
  title,
  description,
  count,
  countLabel,
  actions,
}: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 items-start gap-3">
        <div className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-navy-800 to-navy-950 text-indigo-300 shadow-sm sm:flex">
          {icon}
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-xl font-semibold tracking-tight text-slate-900 sm:text-[1.375rem]">
              {title}
            </h1>
            {count !== undefined && (
              <span
                title={countLabel}
                className="rounded-full bg-slate-200/70 px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-600"
              >
                {count}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-sm text-slate-500">{description}</p>
        </div>
      </div>
      {actions && (
        <div className="flex shrink-0 items-center gap-2">{actions}</div>
      )}
    </div>
  );
}
