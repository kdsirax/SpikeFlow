import type { IExecutionHistoryRepository } from "./execution-history.repository.js";
import type {
  CreateExecutionHistoryInput,
  ExecutionHistory,
  ExecutionHistoryFilter,
  ExecutionHistoryPage,
  ExecutionStats,
} from "./execution-history.types.js";
import { ValidationError } from "../../shared/errors/ValidationError.js";

export const MAX_PAGE_SIZE = 500;
import { logger } from "../../shared/logger/logger.js";

export class ExecutionHistoryService {
  constructor(private readonly repository: IExecutionHistoryRepository) {}

  async recordExecution(input: CreateExecutionHistoryInput): Promise<ExecutionHistory> {
    try {
      const created = await this.repository.create(input);
      logger.info(
        {
          executionId: created.id,
          operationId: created.operationId,
          runtime: created.runtimeChosen,
          responseTime: created.responseTime,
          status: created.status,
          cacheHit: created.cacheHit,
        },
        "Execution recorded"
      );
      return created;
    } catch (error) {
      logger.error(
        {
          error: error instanceof Error ? error.message : String(error),
          operationId: input.operationId,
        },
        "Failed to record execution history"
      );
      throw error;
    }
  }

  async getExecutionHistory(limit?: number): Promise<ExecutionHistory[]> {
    if (limit !== undefined) {
      const page = await this.getExecutionHistoryPage({}, limit, 0);
      return page.items;
    }
    return this.repository.findAll();
  }

  async getExecutionHistoryPage(
    filter: ExecutionHistoryFilter = {},
    limit = 50,
    offset = 0
  ): Promise<ExecutionHistoryPage> {
    if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PAGE_SIZE) {
      throw new ValidationError(`limit must be between 1 and ${MAX_PAGE_SIZE}`);
    }
    if (!Number.isInteger(offset) || offset < 0) {
      throw new ValidationError("offset must be 0 or greater");
    }
    for (const [name, value] of [["from", filter.from], ["to", filter.to]] as const) {
      if (value && Number.isNaN(Date.parse(value))) {
        throw new ValidationError(`${name} must be an ISO date`);
      }
    }
    return this.repository.findPage(filter, limit, offset);
  }

  async getExecutionStats(filter: ExecutionHistoryFilter = {}): Promise<ExecutionStats> {
    return this.repository.getStats(filter);
  }

  async getExecutionById(id: string): Promise<ExecutionHistory | null> {
    return this.repository.findById(id);
  }

  async getExecutionHistoryByOperation(operationId: string): Promise<ExecutionHistory[]> {
    return this.repository.findByOperationId(operationId);
  }
}
