import { trace, context, propagation, SpanStatusCode, type Span, type Context } from "@opentelemetry/api";
import { NodeTracerProvider, BatchSpanProcessor } from "@opentelemetry/sdk-trace-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { logger } from "../logger/logger.js";

let provider: NodeTracerProvider | undefined;

/**
 * Enables OpenTelemetry tracing when OTEL_EXPORTER_OTLP_ENDPOINT is set
 * (e.g. http://otel-collector:4318). Spans are exported over OTLP/HTTP to
 * Jaeger, Tempo, Honeycomb or any OTLP collector. Without the variable,
 * tracing stays a no-op and costs nothing.
 */
export function initTracing(): void {
  const endpoint = process.env.OTEL_EXPORTER_OTLP_ENDPOINT;
  if (!endpoint || provider) return;

  // The exporter reads OTEL_EXPORTER_OTLP_ENDPOINT / _HEADERS itself and
  // appends /v1/traces.
  provider = new NodeTracerProvider({
    resource: resourceFromAttributes({
      "service.name": process.env.OTEL_SERVICE_NAME || "spikeflow-gateway",
    }),
    spanProcessors: [new BatchSpanProcessor(new OTLPTraceExporter())],
  });
  provider.register();
  logger.info({ endpoint }, "OpenTelemetry tracing enabled");
}

export async function shutdownTracing(): Promise<void> {
  await provider?.shutdown();
}

const tracer = trace.getTracer("spikeflow-gateway");

/**
 * Runs `fn` inside an active span named `name` (optionally under `parent`),
 * recording errors and always ending the span.
 */
export async function withSpan<T>(
  name: string,
  attributes: Record<string, string | number | boolean | undefined>,
  fn: (span: Span) => Promise<T>,
  parent?: Context
): Promise<T> {
  const run = (span: Span) =>
    (async () => {
      for (const [k, v] of Object.entries(attributes)) {
        if (v !== undefined) span.setAttribute(k, v);
      }
      try {
        return await fn(span);
      } catch (err) {
        span.recordException(err instanceof Error ? err : new Error(String(err)));
        span.setStatus({ code: SpanStatusCode.ERROR });
        throw err;
      } finally {
        span.end();
      }
    })();

  return parent
    ? tracer.startActiveSpan(name, {}, parent, run)
    : tracer.startActiveSpan(name, run);
}

/** W3C trace-context headers (traceparent/tracestate) for the active span. */
export function traceHeaders(): Record<string, string> {
  const headers: Record<string, string> = {};
  propagation.inject(context.active(), headers);
  return headers;
}

/** Extracts an incoming traceparent so gateway spans join the caller's trace. */
export function contextFromHeaders(headers: Record<string, unknown>): Context {
  return propagation.extract(context.active(), headers);
}
