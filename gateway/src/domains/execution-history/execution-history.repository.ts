import type {
  CreateExecutionHistoryInput,
  ExecutionHistory,
  ExecutionHistoryFilter,
  ExecutionHistoryPage,
  ExecutionStats,
} from "./execution-history.types.js";
import { prisma, type DatabaseClient } from "../../shared/database/prisma.js";
import { handlePrismaError } from "../../shared/database/prisma-error.handler.js";
import type { ExecutionHistory as PrismaExecutionHistory, Prisma } from "../../generated/prisma/client.js";

export interface IExecutionHistoryRepository {
  create(data: CreateExecutionHistoryInput): Promise<ExecutionHistory>;
  findAll(): Promise<ExecutionHistory[]>;
  findById(id: string): Promise<ExecutionHistory | null>;
  findByOperationId(operationId: string): Promise<ExecutionHistory[]>;
  findPage(filter: ExecutionHistoryFilter, limit: number, offset: number): Promise<ExecutionHistoryPage>;
  getStats(filter: ExecutionHistoryFilter): Promise<ExecutionStats>;
}

/** Translates the API filter into a Prisma where clause. */
export function buildExecutionWhere(filter: ExecutionHistoryFilter): Prisma.ExecutionHistoryWhereInput {
  const where: Prisma.ExecutionHistoryWhereInput = {};
  if (filter.operationId) where.operationId = filter.operationId;
  if (filter.runtime) where.runtimeChosen = { equals: filter.runtime, mode: "insensitive" };
  if (filter.status) where.status = { equals: filter.status, mode: "insensitive" };
  if (filter.cacheHit !== undefined) where.cacheHit = filter.cacheHit;
  if (filter.from || filter.to) {
    where.createdAt = {
      ...(filter.from && { gte: new Date(filter.from) }),
      ...(filter.to && { lte: new Date(filter.to) }),
    };
  }
  const search = filter.search?.trim();
  if (search) {
    where.OR = [
      { operation: { name: { contains: search, mode: "insensitive" } } },
      { id: { startsWith: search.toLowerCase() } },
      { operationId: { startsWith: search.toLowerCase() } },
    ];
  }
  return where;
}

export class PrismaExecutionHistoryRepository implements IExecutionHistoryRepository {
  constructor(private readonly db: DatabaseClient = prisma) {}

  private mapToDomain(item: PrismaExecutionHistory): ExecutionHistory {
    return {
      id: item.id,
      operationId: item.operationId,
      runtimeChosen: item.runtimeChosen,
      decisionReason: item.decisionReason,
      cpuUsage: item.cpuUsage,
      memoryUsage: item.memoryUsage,
      cacheHit: item.cacheHit,
      responseTime: item.responseTime,
      status: item.status,
      createdAt: item.createdAt.toISOString(),
    };
  }

  async create(data: CreateExecutionHistoryInput): Promise<ExecutionHistory> {
    try {
      const created = await this.db.executionHistory.create({
        data: {
          operationId: data.operationId,
          runtimeChosen: data.runtimeChosen,
          decisionReason: data.decisionReason ?? null,
          cpuUsage: data.cpuUsage ?? null,
          memoryUsage: data.memoryUsage ?? null,
          cacheHit: data.cacheHit,
          responseTime: data.responseTime,
          status: data.status,
        },
      });
      return this.mapToDomain(created);
    } catch (error) {
      handlePrismaError(error);
    }
  }

  async findAll(): Promise<ExecutionHistory[]> {
    const list = await this.db.executionHistory.findMany({
      orderBy: { createdAt: "desc" },
    });
    return list.map((item) => this.mapToDomain(item));
  }

  async findById(id: string): Promise<ExecutionHistory | null> {
    const item = await this.db.executionHistory.findUnique({
      where: { id },
    });
    return item ? this.mapToDomain(item) : null;
  }

  async findByOperationId(operationId: string): Promise<ExecutionHistory[]> {
    const list = await this.db.executionHistory.findMany({
      where: { operationId },
      orderBy: { createdAt: "desc" },
    });
    return list.map((item) => this.mapToDomain(item));
  }

  async findPage(
    filter: ExecutionHistoryFilter,
    limit: number,
    offset: number
  ): Promise<ExecutionHistoryPage> {
    const where = buildExecutionWhere(filter);
    const [items, totalCount] = await Promise.all([
      this.db.executionHistory.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: offset,
      }),
      this.db.executionHistory.count({ where }),
    ]);
    return { items: items.map((item) => this.mapToDomain(item)), totalCount, limit, offset };
  }

  async getStats(filter: ExecutionHistoryFilter): Promise<ExecutionStats> {
    const where = buildExecutionWhere(filter);
    const [aggregate, cacheHits, failures, byRuntime] = await Promise.all([
      this.db.executionHistory.aggregate({ where, _count: { _all: true }, _avg: { responseTime: true } }),
      this.db.executionHistory.count({ where: { AND: [where, { cacheHit: true }] } }),
      this.db.executionHistory.count({ where: { AND: [where, { status: "FAILED" }] } }),
      this.db.executionHistory.groupBy({ by: ["runtimeChosen"], where, _count: { _all: true } }),
    ]);

    const total = aggregate._count._all;
    const pct = (n: number) => (total === 0 ? 0 : Math.round((n / total) * 100));

    // Merge case variants (e.g. "Docker" and "DOCKER") and sort by count.
    const merged = new Map<string, number>();
    for (const row of byRuntime) {
      const key = row.runtimeChosen.toUpperCase();
      merged.set(key, (merged.get(key) ?? 0) + row._count._all);
    }

    return {
      totalRequests: total,
      avgLatency: Math.round(aggregate._avg.responseTime ?? 0),
      cacheHitRate: pct(cacheHits),
      failureRate: pct(failures),
      runtimeDistribution: [...merged.entries()]
        .map(([runtime, count]) => ({ runtime, count, percentage: pct(count) }))
        .sort((a, b) => b.count - a.count),
    };
  }
}
