import { ReactNode } from "react";

interface StatCardProps {
  title: string;
  value: string | number;
  unit?: string;
  subtext?: string;
  icon: ReactNode;
  trendColor?: "emerald" | "rose" | "cyan" | "indigo" | "amber";
  isLoading?: boolean;
}

// A KPI ("key performance indicator") card: one big number with a label.
// The colored icon tile is the only splash of color, so the number stays
// the first thing your eye lands on.
const TILE_STYLES: Record<NonNullable<StatCardProps["trendColor"]>, string> = {
  cyan: "bg-blue-50 text-blue-600 ring-blue-100",
  indigo: "bg-indigo-50 text-indigo-600 ring-indigo-100",
  emerald: "bg-emerald-50 text-emerald-600 ring-emerald-100",
  rose: "bg-rose-50 text-rose-600 ring-rose-100",
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
};

export function StatCard({
  title,
  value,
  unit,
  subtext,
  icon,
  trendColor = "cyan",
  isLoading = false,
}: StatCardProps) {
  return (
    <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500">{title}</p>

          {isLoading ? (
            <div className="mt-3 space-y-2">
              <div className="h-7 w-24 bg-slate-100 animate-pulse rounded" />
              <div className="h-3 w-32 bg-slate-100 animate-pulse rounded" />
            </div>
          ) : (
            <>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="text-3xl font-semibold text-slate-900 tracking-tight tabular-nums">
                  {value}
                </span>
                {unit && <span className="text-sm font-medium text-slate-500">{unit}</span>}
              </div>
              {subtext && <p className="mt-1 text-xs text-slate-500 truncate">{subtext}</p>}
            </>
          )}
        </div>

        <div
          className={`w-10 h-10 rounded-lg ring-1 flex items-center justify-center flex-shrink-0 ${TILE_STYLES[trendColor]}`}
        >
          {icon}
        </div>
      </div>
    </div>
  );
}
