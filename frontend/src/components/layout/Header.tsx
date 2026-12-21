"use client";

import { RefreshCw } from "lucide-react";

interface HeaderProps {
  title: string;
  subtitle?: string;
  onRefresh?: () => void;
  isLoading?: boolean;
  lastUpdated?: Date | null;
}

// The white bar at the top of every page: page title on the left,
// environment + refresh controls on the right.
export function Header({
  title,
  subtitle,
  onRefresh,
  isLoading = false,
  lastUpdated,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-20 bg-white border-b border-slate-200">
      <div className="h-16 px-6 lg:px-8 flex items-center justify-between gap-4 max-w-7xl mx-auto w-full">
        <div className="min-w-0">
          <h1 className="text-lg font-semibold text-slate-900 tracking-tight truncate">{title}</h1>
          {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          {lastUpdated && (
            <span className="text-xs text-slate-500 hidden md:inline">
              Updated {lastUpdated.toLocaleTimeString()}
            </span>
          )}

          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Local
          </span>

          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={isLoading}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-medium shadow-sm transition-colors disabled:opacity-50 disabled:pointer-events-none"
              title="Refresh data"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-blue-600" : "text-slate-500"}`} />
              <span>{isLoading ? "Refreshing…" : "Refresh"}</span>
            </button>
          )}

          <div
            className="w-8 h-8 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center"
            title="Admin"
          >
            AD
          </div>
        </div>
      </div>
    </header>
  );
}
