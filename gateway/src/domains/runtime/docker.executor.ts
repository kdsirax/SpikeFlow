import type { ExecutionRequest, ExecutionResult, RuntimeExecutor } from "./runtime.types.js";
import { forwardGraphQLRequest } from "./http-forwarder.js";

/**
 * Forwards the request to the GraphQL service's primary (container) endpoint.
 */
export class DockerRuntimeExecutor implements RuntimeExecutor {
  async execute(request: ExecutionRequest): Promise<ExecutionResult> {
    if (!request.targetUrl) {
      throw new Error("Target URL is required for Docker runtime execution.");
    }
    return forwardGraphQLRequest(request.targetUrl, request, { runtimeLabel: "Docker" });
  }
}

export { DockerRuntimeExecutor as DockerExecutor };
