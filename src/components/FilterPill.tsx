import type { ReactNode } from "react";

interface FilterPillProps {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  /** Optional trailing count shown inside the pill. */
  count?: number;
  /** Smaller variant, used for the secondary (subcategory) row. */
  compact?: boolean;
}

/** Rounded filter chip used for categories, note types and task stages. */
export function FilterPill({
  active,
  onClick,
  children,
  count,
  compact = false,
}: FilterPillProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex items-center rounded-full font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 ${
        compact ? "gap-1.5 px-3 py-1 text-xs" : "gap-1.5 px-3.5 py-1.5 text-sm"
      } ${
        active
          ? compact
            ? "bg-indigo-600 text-white shadow-sm"
            : "bg-navy-900 text-white shadow-sm"
          : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50 hover:text-slate-900 hover:ring-slate-300"
      }`}
    >
      {children}
      {count !== undefined && (
        <span
          className={`rounded-full px-1.5 text-[10px] font-semibold tabular-nums ${
            active ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
          }`}
        >
          {count}
        </span>
      )}
    </button>
  );
}
