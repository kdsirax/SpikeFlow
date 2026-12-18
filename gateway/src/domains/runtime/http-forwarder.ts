import type { ExecutionRequest, ExecutionResult } from "./runtime.types.js";
import { logger } from "../../shared/logger/logger.js";
import { AppError } from "../../shared/errors/AppError.js";
import { UpstreamResponseError } from "../../shared/errors/UpstreamResponseError.js";
import { traceHeaders } from "../../shared/tracing/tracing.js";

export interface ForwardOptions {
  /** Label used in logs, e.g. "Docker" or "Serverless". */
  runtimeLabel: string;
  /** Extra headers (e.g. an auth token for a serverless endpoint). */
  headers?: Record<string, string>;
  /** Abort the upstream call after this many milliseconds. */
  timeoutMs?: number;
}

/**
 * POSTs a GraphQL request to `url` and returns the upstream GraphQL body.
 *
 * - 2xx with a GraphQL body → returned as-is.
 * - non-2xx with a GraphQL body → UpstreamResponseError (status + body mirrored to the client).
 * - unreachable / timed out / non-GraphQL response → AppError 502/504.
 */
export async function forwardGraphQLRequest(
  url: string,
  request: ExecutionRequest,
  options: ForwardOptions
): Promise<ExecutionResult> {
  const { query, variables, operationName, requestId } = request;
  const { runtimeLabel } = options;

  logger.debug(
    { requestId, operationName, targetUrl: url, runtime: runtimeLabel },
    `Executing request via ${runtimeLabel} runtime executor`
  );

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    ...options.headers,
    // Propagate the W3C trace context so upstream spans join the gateway's trace.
    ...traceHeaders(),
  };
  if (requestId) {
    headers["x-request-id"] = requestId;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({
        query,
        ...(operationName && { operationName }),
        ...(variables !== undefined && { variables }),
      }),
      ...(options.timeoutMs !== undefined && { signal: AbortSignal.timeout(options.timeoutMs) }),
    });
  } catch (networkError) {
    const timedOut = networkError instanceof Error && networkError.name === "TimeoutError";
    logger.error(
      { requestId, operationName, targetUrl: url, runtime: runtimeLabel, error: String(networkError) },
      timedOut ? "Upstream service timed out" : "Could not reach upstream service"
    );
    if (timedOut) {
      throw new AppError(`Upstream service at ${url} timed out after ${options.timeoutMs}ms`, 504);
    }
    throw new AppError(`Upstream service at ${url} is unreachable`, 502);
  }

  // GraphQL servers commonly answer validation/execution failures with a
  // 4xx/5xx *and* a GraphQL body ({ errors: [...] }). Pass status and body
  // through so the client sees the real upstream errors instead of a generic 500.
  const body = await readJson(response);
  if (body && (body.errors !== undefined || body.data !== undefined)) {
    if (response.ok) {
      return body;
    }
    logger.warn(
      { requestId, operationName, targetUrl: url, runtime: runtimeLabel, status: response.status },
      "Upstream service returned GraphQL errors"
    );
    throw new UpstreamResponseError(response.status, body);
  }

  logger.error(
    {
      requestId,
      operationName,
      targetUrl: url,
      runtime: runtimeLabel,
      status: response.status,
      statusText: response.statusText,
    },
    "Upstream service returned a non-GraphQL response"
  );
  throw new AppError(`Upstream service responded with ${response.status} ${response.statusText}`, 502);
}

async function readJson(response: Response): Promise<ExecutionResult | null> {
  try {
    const parsed: unknown = await response.json();
    return parsed && typeof parsed === "object" ? (parsed as ExecutionResult) : null;
  } catch {
    return null;
  }
}
