import type { IOperationRepository } from "../operation/operation.repository.js";
import type { IRoutingPolicyRepository } from "../routing-policy/routing-policy.repository.js";
import type { MetricsService } from "../metrics/metrics.service.js";
import type { RoutingDecision, RoutingDecisionContext } from "./decison-engine.types.js";
import { Runtime } from "../routing-policy/routing-policy.types.js";
import { logger } from "../../shared/logger/logger.js";
import { NotFoundError } from "../../shared/errors/NotFoundError.js";

export class DecisionEngineService {
  constructor(
    private readonly operationRepository: IOperationRepository,
    private readonly routingPolicyRepository: IRoutingPolicyRepository,
    private readonly metricsService: MetricsService
  ) {}

  /**
   * Host memory % above which traffic is offloaded to serverless.
   * Configurable via MEMORY_THRESHOLD_PERCENT (default 90).
   */
  private readonly memoryThresholdPercent = Number(process.env.MEMORY_THRESHOLD_PERCENT) || 90;

  async makeRoutingDecision(
    operationId: string,
    context: RoutingDecisionContext = {}
  ): Promise<RoutingDecision> {
    // ── Collect real system metrics ────────────────────────────────────────
    const metrics = await this.metricsService.getSystemMetrics();

    const operation = await this.operationRepository.findById(operationId);
    if (!operation) {
      throw new NotFoundError(`Operation not found with ID: ${operationId}`);
    }

    const policy = await this.routingPolicyRepository.findByOperationId(operationId);
    if (!policy) {
      throw new NotFoundError(`Routing policy not found for operation ID: ${operationId}`);
    }

    logger.debug(
      {
        operationId,
        cpuUsage: metrics.cpuUsage,
        memoryPercent: metrics.memoryUsage.usagePercent,
        cpuThreshold: policy.cpuThreshold,
        requestThreshold: policy.requestThreshold,
        metricsTimestamp: metrics.timestamp,
      },
      "Evaluating routing policy against real metrics"
    );

    const cpuUsage = metrics.cpuUsage;
    const memoryPercent = metrics.memoryUsage.usagePercent;
    const requestRate = context.requestRate;
    const decide = (runtime: Runtime, reason: string): RoutingDecision => ({
      runtime,
      reason,
      cpuUsage,
      memoryPercent,
      ...(requestRate !== undefined && { requestRate }),
    });

    let decision: RoutingDecision;

    if (!policy.enabled) {
      decision = decide(
        policy.preferredRuntime || Runtime.DOCKER,
        "Routing policy is disabled; defaulting to preferred runtime"
      );
    } else if (operation.type === "MUTATION" && operation.requiresDatabase) {
      // Transactional writes stay on the container that holds the DB connection pool.
      decision = decide(
        Runtime.DOCKER,
        "Database mutation pinned to Docker to keep its transactional connection pool"
      );
    } else if (cpuUsage > policy.cpuThreshold) {
      decision = decide(
        Runtime.SERVERLESS,
        `CPU usage (${cpuUsage}%) exceeded policy threshold (${policy.cpuThreshold}%)`
      );
    } else if (requestRate !== undefined && requestRate > policy.requestThreshold) {
      decision = decide(
        Runtime.SERVERLESS,
        `Request rate (${requestRate} req/min) exceeded policy threshold (${policy.requestThreshold} req/min)`
      );
    } else if (memoryPercent > this.memoryThresholdPercent) {
      decision = decide(
        Runtime.SERVERLESS,
        `Memory usage (${memoryPercent}%) exceeded host threshold (${this.memoryThresholdPercent}%)`
      );
    } else {
      const rateNote = requestRate !== undefined ? `, ${requestRate} req/min` : "";
      decision = decide(
        policy.preferredRuntime,
        `Metrics within thresholds — CPU ${cpuUsage}%, Memory ${memoryPercent}%${rateNote}; using preferred runtime`
      );
    }

    logger.info({ operationId, runtime: decision.runtime, reason: decision.reason }, "Decision made");
    return decision;
  }

  async makeDecision(operationId: string, context?: RoutingDecisionContext): Promise<RoutingDecision> {
    return this.makeRoutingDecision(operationId, context);
  }
}