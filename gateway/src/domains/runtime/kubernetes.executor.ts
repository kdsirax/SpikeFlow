import type { ExecutionRequest, ExecutionResult, RuntimeExecutor } from "./runtime.types.js";
import { forwardGraphQLRequest } from "./http-forwarder.js";
import { AppError } from "../../shared/errors/AppError.js";

export interface KubernetesExecutorOptions {
  /**
   * Sent as `Authorization: Bearer <token>` to every Kubernetes endpoint.
   * Defaults to the KUBERNETES_AUTH_TOKEN environment variable.
   */
  authToken?: string | undefined;
  /** Upstream timeout in ms. Defaults to KUBERNETES_TIMEOUT_MS, or 15000. */
  timeoutMs?: number | undefined;
}

/**
 * Forwards the request to the GraphQL service's Kubernetes Service URL, e.g.
 * http://products.default.svc.cluster.local/graphql or an Ingress URL. Scaling
 * is left to Kubernetes (HPA/KEDA); the gateway only picks this runtime.
 * The URL comes from GraphQLService.kubernetesEndpoint, passed as request.kubernetesUrl.
 */
export class KubernetesRuntimeExecutor implements RuntimeExecutor {
  private readonly authToken: string | undefined;
  private readonly timeoutMs: number;

  constructor(options: KubernetesExecutorOptions = {}) {
    this.authToken = options.authToken ?? process.env.KUBERNETES_AUTH_TOKEN ?? undefined;
    this.timeoutMs = options.timeoutMs ?? (Number(process.env.KUBERNETES_TIMEOUT_MS) || 15000);
  }

  async execute(request: ExecutionRequest): Promise<ExecutionResult> {
    const url = request.kubernetesUrl;
    if (!url) {
      throw new AppError(
        "No Kubernetes endpoint is configured for this GraphQL service. Set kubernetesEndpoint on the service.",
        502
      );
    }

    return forwardGraphQLRequest(url, request, {
      runtimeLabel: "Kubernetes",
      timeoutMs: this.timeoutMs,
      ...(this.authToken && { headers: { Authorization: `Bearer ${this.authToken}` } }),
    });
  }
}

export { KubernetesRuntimeExecutor as KubernetesExecutor };
