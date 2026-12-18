import type { IOperationRepository } from "./operation.repository.js";
import type { IGraphQLServiceRepository } from "../graphql-service/graphql-service.repository.js";
import type { CreateOperationInput, UpdateOperationInput, Operation } from "./operation.types.js";
import { CacheKeys, CacheService } from "../../shared/cache/cache.service.js";
import { NotFoundError } from "../../shared/errors/NotFoundError.js";
import { ValidationError } from "../../shared/errors/ValidationError.js";
import { logger } from "../../shared/logger/logger.js";

export class OperationService {
  constructor(
    private readonly repository: IOperationRepository,
    private readonly graphqlServiceRepository: IGraphQLServiceRepository,
    private readonly cache: CacheService
  ) {}

  async createOperation(input: CreateOperationInput): Promise<Operation> {
    const service = await this.graphqlServiceRepository.findById(input.graphQLServiceId);
    if (!service) {
      throw new NotFoundError("GraphQL Service not found");
    }

    await this.assertNameAvailable(input.name);

    const created = await this.repository.create(input);
    logger.info({ operationId: created.id, name: created.name }, "Operation created");
    return created;
  }

  async updateOperation(id: string, input: UpdateOperationInput): Promise<Operation> {
    const existing = await this.repository.findById(id);
    if (!existing) {
      throw new NotFoundError("Operation not found");
    }

    if (input.graphQLServiceId) {
      const service = await this.graphqlServiceRepository.findById(input.graphQLServiceId);
      if (!service) {
        throw new NotFoundError("GraphQL Service not found");
      }
    }

    if (input.name !== undefined && input.name !== existing.name) {
      await this.assertNameAvailable(input.name, id);
    }

    const updated = await this.repository.update(id, input);
    await this.invalidateCacheByName(existing.name);
    if (updated.name !== existing.name) {
      await this.invalidateCacheByName(updated.name);
    }
    logger.info({ operationId: updated.id, name: updated.name }, "Operation updated");
    return updated;
  }

  async deleteOperation(id: string): Promise<boolean> {
    const existing = await this.repository.findById(id);
    if (!existing) {
      throw new NotFoundError("Operation not found");
    }

    const deleted = await this.repository.delete(id);
    await this.invalidateCacheByName(existing.name);
    logger.info({ operationId: id, name: existing.name }, "Operation deleted");
    return deleted;
  }

  async getOperations(): Promise<Operation[]> {
    return this.repository.findAll();
  }

  async getOperationById(id: string): Promise<Operation | null> {
    return this.repository.findById(id);
  }

  /**
   * The gateway routes a request by its GraphQL operation name alone, so a
   * name must identify exactly one registered operation.
   */
  private async assertNameAvailable(name: string, exceptId?: string): Promise<void> {
    const clash = await this.repository.findByName(name);
    if (clash && clash.id !== exceptId) {
      throw new ValidationError(
        `An operation named '${name}' is already registered. Operation names must be unique because the gateway routes by name.`
      );
    }
  }

  /**
   * Update an operation and invalidate its cache entry.
   * Pattern: Update DB → Delete cache → next request reloads from Postgres.
   */
  async invalidateCacheByName(operationName: string): Promise<void> {
    await Promise.all([
      this.cache.delete(CacheKeys.operation(operationName)),
      this.cache.delete(CacheKeys.resolvedRequest(operationName)),
    ]);
    logger.info({ operationName }, "Operation cache invalidated");
  }
}
