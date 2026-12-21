"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { Header } from "@/components/layout/Header";
import { RecentExecutions } from "@/components/dashboard/RecentExecutions";
import { ErrorState } from "@/components/dashboard/ErrorState";
import { graphqlRequest } from "@/lib/graphql";
import { GET_EXECUTION_HISTORY } from "@/lib/queries";
import type { ExecutionHistory, ExecutionHistoryFilter, Operation } from "@/lib/types";
import { Search, Filter, ChevronLeft, ChevronRight } from "lucide-react";

interface ExecutionHistoryResponse {
  executionHistoryPage: {
    items: ExecutionHistory[];
    totalCount: number;
  };
  operations: Operation[];
}

const PAGE_SIZE = 50;

export default function ExecutionsPage() {
  const [executions, setExecutions] = useState<ExecutionHistory[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [operations, setOperations] = useState<Operation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [runtimeFilter, setRuntimeFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [cacheFilter, setCacheFilter] = useState("ALL");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  // Debounce the search box so typing doesn't fire a request per keystroke.
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Filters are applied by the server; rebuild them when any control changes.
  const filter = useMemo<ExecutionHistoryFilter>(() => {
    const f: ExecutionHistoryFilter = {};
    if (debouncedSearch) f.search = debouncedSearch;
    if (runtimeFilter !== "ALL") f.runtime = runtimeFilter;
    if (statusFilter !== "ALL") f.status = statusFilter;
    if (cacheFilter !== "ALL") f.cacheHit = cacheFilter === "HIT";
    return f;
  }, [debouncedSearch, runtimeFilter, statusFilter, cacheFilter]);

  const fetchData = useCallback(async (showLoading = true) => {
    if (showLoading) setIsLoading(true);
    else setIsRefreshing(true);

    setError(null);
    try {
      const data = await graphqlRequest<ExecutionHistoryResponse>(GET_EXECUTION_HISTORY, {
        filter,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      setExecutions(data.executionHistoryPage?.items || []);
      setTotalCount(data.executionHistoryPage?.totalCount ?? 0);
      setOperations(data.operations || []);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load execution history");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [filter, page]);

  useEffect(() => {
    // Kick off the initial load outside the effect body so state updates
    // happen in a callback, not synchronously during the effect.
    const timer = setTimeout(() => fetchData(true), 0);
    return () => clearTimeout(timer);
  }, [fetchData]);

  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const firstRow = totalCount === 0 ? 0 : page * PAGE_SIZE + 1;
  const lastRow = Math.min(totalCount, (page + 1) * PAGE_SIZE);

  return (
    <div className="flex-1 flex flex-col">
      <Header
        title="Execution History"
        subtitle="Complete persistent telemetry and decision audit log"
        onRefresh={() => fetchData(false)}
        isLoading={isRefreshing || isLoading}
        lastUpdated={lastUpdated}
      />

      <div className="flex-1 p-6 lg:p-8 space-y-6 max-w-7xl w-full mx-auto">
        {error ? (
          <ErrorState
            message={error}
            onRetry={() => fetchData(true)}
            isRetrying={isLoading}
          />
        ) : (
          <>
            {/* Filter Bar */}
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3 items-center justify-between">
              {/* Search input */}
              <div className="relative w-full md:w-80">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by operation or ID..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(0);
                  }}
                  className="w-full bg-white border border-slate-200 rounded-lg pl-9 pr-4 py-2 text-xs text-slate-800 placeholder:text-slate-400 font-sans focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15"
                />
              </div>

              {/* Filter Selects */}
              <div className="flex items-center gap-2.5 w-full md:w-auto flex-wrap">
                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-mono">
                  <Filter className="w-3.5 h-3.5" />
                  <span>Filters:</span>
                </div>

                {/* Runtime Filter */}
                <select
                  value={runtimeFilter}
                  onChange={(e) => {
                    setRuntimeFilter(e.target.value);
                    setPage(0);
                  }}
                  className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 font-sans focus:outline-none focus:border-blue-500"
                >
                  <option value="ALL">All Runtimes</option>
                  <option value="DOCKER">Docker</option>
                  <option value="SERVERLESS">Serverless</option>
                  <option value="KUBERNETES">Kubernetes</option>
                </select>

                {/* Status Filter */}
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(0);
                  }}
                  className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 font-sans focus:outline-none focus:border-blue-500"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="SUCCESS">Success</option>
                  <option value="FAILED">Failed</option>
                </select>

                {/* Cache Filter */}
                <select
                  value={cacheFilter}
                  onChange={(e) => {
                    setCacheFilter(e.target.value);
                    setPage(0);
                  }}
                  className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs text-slate-700 font-sans focus:outline-none focus:border-blue-500"
                >
                  <option value="ALL">All Cache</option>
                  <option value="HIT">Cache HIT</option>
                  <option value="MISS">Cache MISS</option>
                </select>
              </div>
            </div>

            {/* Results count info */}
            <div className="flex items-center justify-between text-xs font-mono text-slate-500 px-1">
              <span>
                Showing {firstRow}–{lastRow} of {totalCount.toLocaleString()} executions
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0 || isLoading || isRefreshing}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:border-blue-300"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Prev
                </button>
                <span>
                  Page {page + 1} of {pageCount}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
                  disabled={page + 1 >= pageCount || isLoading || isRefreshing}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed hover:border-blue-300"
                  aria-label="Next page"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Executions Table */}
            <RecentExecutions
              executions={executions}
              operations={operations}
              isLoading={isLoading}
              viewAllLink={false}
            />
          </>
        )}
      </div>
    </div>
  );
}
