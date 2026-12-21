"use client";

import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from "recharts";
import type { PerformancePoint } from "@/lib/types";

interface PerformanceChartProps {
  data: PerformancePoint[];
  avgLatency: number;
  isLoading?: boolean;
}

export function PerformanceChart({
  data,
  avgLatency,
  isLoading = false,
}: PerformanceChartProps) {
  return (
    <div className="p-6 rounded-xl bg-white border border-slate-200 shadow-sm flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Request Performance
            </h2>
            <p className="text-xs text-slate-500">
              Execution latency timeline (ms) across recent operations
            </p>
          </div>
          {avgLatency > 0 && (
            <div className="flex items-center gap-2 text-xs text-blue-600 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-md whitespace-nowrap">
              <span>Avg: {avgLatency} ms</span>
            </div>
          )}
        </div>

        {isLoading ? (
          <div className="h-64 flex items-center justify-center">
            <div className="space-y-3 w-full animate-pulse">
              <div className="h-44 bg-slate-100 rounded"></div>
              <div className="h-4 bg-slate-100 rounded w-1/2"></div>
            </div>
          </div>
        ) : data.length === 0 ? (
          <div className="h-64 flex flex-col items-center justify-center text-center text-slate-500 text-xs border border-dashed border-slate-200 rounded-lg p-6">
            <p className="text-slate-700 font-medium mb-1">No latency metrics recorded yet</p>
            <p className="text-slate-500">Send GraphQL requests through SpikeFlow to populate latency timeline.</p>
          </div>
        ) : (
          <div className="h-64 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="latencyFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563eb" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="time"
                  stroke="#94a3b8"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#94a3b8"
                  fontSize={10}
                  tickLine={false}
                  axisLine={false}
                  unit="ms"
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload as PerformancePoint;
                      return (
                        <div className="p-3 bg-white border border-slate-200 rounded-lg shadow-xl text-xs space-y-1 backdrop-blur-md">
                          <div className="text-slate-800 font-bold font-sans flex items-center justify-between gap-4">
                            <span>{d.operationName}</span>
                            <span className={d.status === "SUCCESS" ? "text-emerald-600" : "text-rose-600"}>
                              ● {d.status}
                            </span>
                          </div>
                          <div className="text-blue-600 font-bold text-sm">
                            {d.responseTime} ms
                          </div>
                          <div className="text-slate-500 flex items-center justify-between gap-4 text-[11px]">
                            <span>Runtime: <strong className="text-slate-700">{d.runtime}</strong></span>
                            <span>Cache: <strong className={d.cacheHit ? "text-emerald-600" : "text-slate-500"}>{d.cacheHit ? "HIT" : "MISS"}</strong></span>
                          </div>
                          <div className="text-slate-500 text-[10px] pt-1 border-t border-slate-200">
                            {d.time}
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                {avgLatency > 0 && (
                  <ReferenceLine
                    y={avgLatency}
                    stroke="#2563eb"
                    strokeDasharray="4 4"
                    label={{
                      value: `Avg ${avgLatency}ms`,
                      fill: "#2563eb",
                      fontSize: 10,
                      position: "insideTopRight",
                    }}
                  />
                )}
                <Area
                  type="monotone"
                  dataKey="responseTime"
                  stroke="#2563eb"
                  fill="url(#latencyFill)"
                  strokeWidth={2}
                  dot={false}
                  activeDot={{ r: 5, fill: "#3b82f6", stroke: "#fff", strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-slate-200 text-[11px] text-slate-500 flex items-center justify-between">
        <span>Metric</span>
        <span className="text-slate-700">Execution Latency (performance.now)</span>
      </div>
    </div>
  );
}
