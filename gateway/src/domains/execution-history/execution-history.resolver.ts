import type { ExecutionHistoryService } from "./execution-history.service.js";
import type { ExecutionHistoryFilter } from "./execution-history.types.js";

/** GraphQL passes null for omitted nullable fields; drop them. */
function cleanFilter(filter?: Record<string, unknown> | null): ExecutionHistoryFilter {
  if (!filter) return {};
  return Object.fromEntries(
    Object.entries(filter).filter(([, v]) => v !== null && v !== undefined)
  ) as ExecutionHistoryFilter;
}

interface ExecutionHistoryContext {
  executionHistoryService: ExecutionHistoryService;
}

export const resolvers = {
  Query: {
    executionHistory: async (
      _parent: unknown,
      { limit }: { limit?: number | null },
      context: ExecutionHistoryContext
    ) => {
      return context.executionHistoryService.getExecutionHistory(limit ?? undefined);
    },
    executionHistoryPage: async (
      _parent: unknown,
      args: { filter?: Record<string, unknown> | null; limit?: number | null; offset?: number | null },
      context: ExecutionHistoryContext
    ) => {
      return context.executionHistoryService.getExecutionHistoryPage(
        cleanFilter(args.filter),
        args.limit ?? 50,
        args.offset ?? 0
      );
    },
    executionStats: async (
      _parent: unknown,
      args: { filter?: Record<string, unknown> | null },
      context: ExecutionHistoryContext
    ) => {
      return context.executionHistoryService.getExecutionStats(cleanFilter(args.filter));
    },
    executionHistoryById: async (
      _parent: unknown,
      { id }: { id: string },
      context: ExecutionHistoryContext
    ) => {
      return context.executionHistoryService.getExecutionById(id);
    },
    executionHistoryByOperation: async (
      _parent: unknown,
      { operationId }: { operationId: string },
      context: ExecutionHistoryContext
    ) => {
      return context.executionHistoryService.getExecutionHistoryByOperation(operationId);
    },
  },
};
