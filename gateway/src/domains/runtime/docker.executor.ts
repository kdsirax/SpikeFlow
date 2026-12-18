import type { ExecutionRequest, ExecutionResult, RuntimeExecutor } from "./runtime.types.js";
import { logger } from "../../shared/logger/logger.js";
import { AppError } from "../../shared/errors/AppError.js";
import { UpstreamResponseError } from "../../shared/errors/UpstreamResponseError.js";

export class DockerRuntimeExecutor implements RuntimeExecutor {
  async execute(request: ExecutionRequest): Promise<ExecutionResult> {
    const { targetUrl, query, variables, operationName, requestId } = request;

    if (!targetUrl) {
      throw new Error("Target URL is required for Docker runtime execution.");
    }

    logger.debug(
      {
        requestId,
        operationName,
        targetUrl,
        runtime: "Docker",
      },
      "Executing request via Docker Runtime Executor"
    );

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };

    if (requestId) {
      headers["x-request-id"] = requestId;
    }

    let response: Response;
    try {
      response = await fetch(targetUrl, {
        method: "POST",
        headers,
        body: JSON.stringify({
          query,
          ...(operationName && { operationName }),
          ...(variables !== undefined && { variables }),
        }),
      });
    } catch (networkError) {
      logger.error(
        { requestId, operationName, targetUrl, error: String(networkError) },
        "Docker runtime could not reach upstream service"
      );
      throw new AppError(`Upstream service at ${targetUrl} is unreachable`, 502);
    }

    // GraphQL servers commonly answer validation/execution failures with a
    // 4xx/5xx *and* a GraphQL body ({ errors: [...] }). Pass status and body
    // through so the client sees the real upstream errors instead of a generic 500.
    const body = await this.readJson(response);
    if (body && (body.errors !== undefined || body.data !== undefined)) {
      if (response.ok) {
        return body;
      }
      logger.warn(
        { requestId, operationName, targetUrl, status: response.status },
        "Upstream service returned GraphQL errors"
      );
      throw new UpstreamResponseError(response.status, body);
    }

    logger.error(
      {
        requestId,
        operationName,
        targetUrl,
        status: response.status,
        statusText: response.statusText,
      },
      "Docker runtime upstream service returned a non-GraphQL response"
    );
    throw new AppError(
      `Upstream service responded with ${response.status} ${response.statusText}`,
      502
    );
  }

  private async readJson(response: Response): Promise<ExecutionResult | null> {
    try {
      const parsed: unknown = await response.json();
      return parsed && typeof parsed === "object" ? (parsed as ExecutionResult) : null;
    } catch {
      return null;
    }
  }
}

export { DockerRuntimeExecutor as DockerExecutor };
