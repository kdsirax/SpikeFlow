export const typeDefs = `#graphql
  type ExecutionHistory {
    id: ID!
    operationId: ID!
    runtimeChosen: String!
    decisionReason: String
    cpuUsage: Float
    memoryUsage: Float
    cacheHit: Boolean!
    responseTime: Int!
    status: String!
    createdAt: String!
  }

  input ExecutionHistoryFilter {
    operationId: ID
    "DOCKER, SERVERLESS, or any registered runtime (case-insensitive)"
    runtime: String
    "SUCCESS or FAILED (case-insensitive)"
    status: String
    cacheHit: Boolean
    "Matches operation name (case-insensitive) or an id prefix"
    search: String
    "ISO timestamp, inclusive"
    from: String
    "ISO timestamp, inclusive"
    to: String
  }

  type ExecutionHistoryPage {
    items: [ExecutionHistory!]!
    totalCount: Int!
    limit: Int!
    offset: Int!
  }

  type RuntimeCount {
    runtime: String!
    count: Int!
    percentage: Int!
  }

  type ExecutionStats {
    totalRequests: Int!
    avgLatency: Int!
    cacheHitRate: Int!
    failureRate: Int!
    runtimeDistribution: [RuntimeCount!]!
  }

  extend type Query {
    "Newest first. Pass limit to cap the result; prefer executionHistoryPage for large datasets."
    executionHistory(limit: Int): [ExecutionHistory!]!
    "Server-side filtered, paginated history (newest first). limit 1-500, default 50."
    executionHistoryPage(filter: ExecutionHistoryFilter, limit: Int = 50, offset: Int = 0): ExecutionHistoryPage!
    "Aggregates computed in the database over the filtered history."
    executionStats(filter: ExecutionHistoryFilter): ExecutionStats!
    executionHistoryById(id: ID!): ExecutionHistory
    executionHistoryByOperation(operationId: ID!): [ExecutionHistory!]!
  }
`;
