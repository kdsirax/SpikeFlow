import type { Runtime } from "../routing-policy/routing-policy.types.js";
import type { SystemMetrics } from "../metrics/metrics.types.js";

export type { SystemMetrics };

export interface RoutingDecision {
  runtime: Runtime;
  reason: string;
  cpuUsage?: number;
  memoryPercent?: number;
  /** Requests for this operation in the last 60s, when the caller tracked it. */
  requestRate?: number;
}

export interface RoutingDecisionContext {
  /** Current request velocity for the operation (requests per minute). */
  requestRate?: number | undefined;
}

export type RuntimeDecision = RoutingDecision;