import client from "prom-client";

/**
 * Prometheus metrics for the gateway, served at GET /metrics.
 * Includes Node.js process defaults (CPU, memory, event loop lag, GC) with the
 * `spikeflow_` prefix, plus routing/execution metrics below.
 */
export const metricsRegistry = new client.Registry();
client.collectDefaultMetrics({ register: metricsRegistry, prefix: "spikeflow_" });

/** Every request the gateway executed, by outcome. */
export const gatewayRequestsTotal = new client.Counter({
  name: "spikeflow_gateway_requests_total",
  help: "GraphQL requests executed by the gateway",
  labelNames: ["operation", "runtime", "status", "cache"] as const,
  registers: [metricsRegistry],
});

/** End-to-end execution latency (upstream call), by runtime. */
export const gatewayRequestDuration = new client.Histogram({
  name: "spikeflow_gateway_request_duration_seconds",
  help: "Time spent executing a GraphQL request on the chosen runtime",
  labelNames: ["operation", "runtime", "status"] as const,
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10, 30],
  registers: [metricsRegistry],
});

/** Requests rejected before execution (bad query, unknown operation, upstream errors…). */
export const gatewayRejectedTotal = new client.Counter({
  name: "spikeflow_gateway_rejected_total",
  help: "Gateway requests that ended in an error response, by HTTP status",
  labelNames: ["status_code"] as const,
  registers: [metricsRegistry],
});

/** Routing decisions made by the decision engine, by runtime and trigger. */
export const routingDecisionsTotal = new client.Counter({
  name: "spikeflow_routing_decisions_total",
  help: "Routing decisions made by the decision engine",
  labelNames: ["runtime", "trigger"] as const,
  registers: [metricsRegistry],
});

/** Classifies a decision reason into a low-cardinality trigger label. */
export function decisionTrigger(reason: string): string {
  if (reason.startsWith("CPU usage")) return "cpu";
  if (reason.startsWith("Request rate")) return "request_rate";
  if (reason.startsWith("Memory usage")) return "memory";
  if (reason.startsWith("Database mutation")) return "db_mutation";
  if (reason.startsWith("Routing policy is disabled")) return "policy_disabled";
  return "preferred";
}

/** Records one executed request. Never throws. */
export function observeExecution(labels: {
  operation: string;
  runtime: string;
  status: string;
  cacheHit: boolean;
  durationMs: number;
}): void {
  try {
    const runtime = labels.runtime.toUpperCase();
    gatewayRequestsTotal.inc({
      operation: labels.operation,
      runtime,
      status: labels.status,
      cache: labels.cacheHit ? "hit" : "miss",
    });
    gatewayRequestDuration.observe(
      { operation: labels.operation, runtime, status: labels.status },
      labels.durationMs / 1000
    );
  } catch {
    // Metrics must never affect request handling.
  }
}
