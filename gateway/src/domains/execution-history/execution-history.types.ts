export interface ExecutionHistory {
  id: string;
  operationId: string;
  runtimeChosen: string;
  decisionReason?: string | null | undefined;
  cpuUsage?: number | null | undefined;
  memoryUsage?: number | null | undefined;
  cacheHit: boolean;
  responseTime: number;
  status: string;
  createdAt: string;
}

export interface CreateExecutionHistoryInput {
  operationId: string;
  runtimeChosen: string;
  decisionReason?: string | null | undefined;
  cpuUsage?: number | null | undefined;
  memoryUsage?: number | null | undefined;
  cacheHit: boolean;
  responseTime: number;
  status: string;
}

export interface ExecutionHistoryFilter {
  operationId?: string | undefined;
  runtime?: string | undefined;
  status?: string | undefined;
  cacheHit?: boolean | undefined;
  /** Case-insensitive match on operation name, or a prefix of the execution/operation id. */
  search?: string | undefined;
  /** ISO timestamps (inclusive). */
  from?: string | undefined;
  to?: string | undefined;
}

export interface ExecutionHistoryPage {
  items: ExecutionHistory[];
  totalCount: number;
  limit: number;
  offset: number;
}

export interface RuntimeCount {
  runtime: string;
  count: number;
  percentage: number;
}

export interface ExecutionStats {
  totalRequests: number;
  avgLatency: number;
  cacheHitRate: number;
  failureRate: number;
  runtimeDistribution: RuntimeCount[];
}
