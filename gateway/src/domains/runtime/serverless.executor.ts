import type { ExecutionRequest, ExecutionResult, RuntimeExecutor } from "./runtime.types.js";
import { forwardGraphQLRequest } from "./http-forwarder.js";
import { AppError } from "../../shared/errors/AppError.js";

export interface ServerlessExecutorOptions {
  /**
   * Sent as `Authorization: Bearer <token>` to every serverless endpoint.
   * Defaults to the SERVERLESS_AUTH_TOKEN environment variable.
   */
  authToken?: string | undefined;
  /**
   * Upstream timeout in ms (serverless cold starts can be slow).
   * Defaults to SERVERLESS_TIMEOUT_MS, or 30000.
   */
  timeoutMs?: number | undefined;
}

/**
 * Forwards the request to the GraphQL service's serverless HTTP endpoint
 * (a Lambda function URL, Cloud Run, Vercel or any URL that speaks GraphQL over HTTP).
 * The URL comes from GraphQLService.serverlessEndpoint, passed as request.serverlessUrl.
 */
export class ServerlessRuntimeExecutor implements RuntimeExecutor {
  private readonly authToken: string | undefined;
  private readonly timeoutMs: number;

  constructor(options: ServerlessExecutorOptions = {}) {
    this.authToken = options.authToken ?? process.env.SERVERLESS_AUTH_TOKEN ?? undefined;
    this.timeoutMs = options.timeoutMs ?? (Number(process.env.SERVERLESS_TIMEOUT_MS) || 30000);
  }

  async execute(request: ExecutionRequest): Promise<ExecutionResult> {
    const url = request.serverlessUrl;
    if (!url) {
      throw new AppError(
        "No serverless endpoint is configured for this GraphQL service. Set serverlessEndpoint on the service.",
        502
      );
    }

    return forwardGraphQLRequest(url, request, {
      runtimeLabel: "Serverless",
      timeoutMs: this.timeoutMs,
      ...(this.authToken && { headers: { Authorization: `Bearer ${this.authToken}` } }),
    });
  }
}

export { ServerlessRuntimeExecutor as ServerlessExecutor };
