/** Color choices for template categories. Classes are literal so Tailwind picks them up. */
export const CATEGORY_COLORS = {
  sky: {
    badge: "bg-sky-50 text-sky-700 ring-sky-600/20",
    swatch: "bg-sky-500",
  },
  blue: {
    badge: "bg-blue-50 text-blue-700 ring-blue-600/20",
    swatch: "bg-blue-500",
  },
  indigo: {
    badge: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
    swatch: "bg-indigo-500",
  },
  violet: {
    badge: "bg-violet-50 text-violet-700 ring-violet-600/20",
    swatch: "bg-violet-500",
  },
  fuchsia: {
    badge: "bg-fuchsia-50 text-fuchsia-700 ring-fuchsia-600/20",
    swatch: "bg-fuchsia-500",
  },
  rose: {
    badge: "bg-rose-50 text-rose-700 ring-rose-600/20",
    swatch: "bg-rose-500",
  },
  amber: {
    badge: "bg-amber-50 text-amber-700 ring-amber-600/20",
    swatch: "bg-amber-500",
  },
  lime: {
    badge: "bg-lime-50 text-lime-700 ring-lime-700/20",
    swatch: "bg-lime-500",
  },
  emerald: {
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
    swatch: "bg-emerald-500",
  },
  cyan: {
    badge: "bg-cyan-50 text-cyan-700 ring-cyan-600/20",
    swatch: "bg-cyan-500",
  },
  slate: {
    badge: "bg-slate-100 text-slate-600 ring-slate-500/20",
    swatch: "bg-slate-500",
  },
} as const;

export type CategoryColor = keyof typeof CATEGORY_COLORS;

export const CATEGORY_COLOR_KEYS = Object.keys(
  CATEGORY_COLORS
) as CategoryColor[];

export function isCategoryColor(value: unknown): value is CategoryColor {
  return typeof value === "string" && value in CATEGORY_COLORS;
}

/** Badge classes for a category, falling back to a palette color by position. */
export function categoryBadgeClass(
  color: string | undefined,
  fallbackIndex: number
): string {
  const key = isCategoryColor(color)
    ? color
    : CATEGORY_COLOR_KEYS[fallbackIndex % CATEGORY_COLOR_KEYS.length];
  return CATEGORY_COLORS[key].badge;
}
