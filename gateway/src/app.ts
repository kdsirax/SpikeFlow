import { ApolloServer } from "@apollo/server";
import { unwrapResolverError } from "@apollo/server/errors";
import { expressMiddleware } from "@as-integrations/express5";
import express from "express";
import cors from "cors";

import { AppError } from "./shared/errors/AppError.js";

import { typeDefs as organizationTypeDefs } from "./domains/organization/organization.schema.js";
import { resolvers as organizationResolvers } from "./domains/organization/organization.resolver.js";
import { PrismaOrganizationRepository } from "./domains/organization/organization.repository.js";
import { OrganizationService } from "./domains/organization/organization.service.js";

import { typeDefs as applicationTypeDefs } from "./domains/application/application.schema.js";
import { resolvers as applicationResolvers } from "./domains/application/application.resolver.js";
import { PrismaApplicationRepository } from "./domains/application/application.repository.js";
import { ApplicationService } from "./domains/application/application.service.js";

import { typeDefs as graphqlServiceTypeDefs } from "./domains/graphql-service/graphql-service.schema.js";
import { resolvers as graphqlServiceResolvers } from "./domains/graphql-service/graphql-service.resolver.js";
import { PrismaGraphQLServiceRepository } from "./domains/graphql-service/graphql-service.repository.js";
import { GraphQLServiceService } from "./domains/graphql-service/graphql-service.service.js";

import { typeDefs as operationTypeDefs } from "./domains/operation/operation.schema.js";
import { resolvers as operationResolvers } from "./domains/operation/operation.resolver.js";
import { PrismaOperationRepository } from "./domains/operation/operation.repository.js";
import { OperationService } from "./domains/operation/operation.service.js";

import { typeDefs as routingPolicyTypeDefs } from "./domains/routing-policy/routing-policy.schema.js";
import { resolvers as routingPolicyResolvers } from "./domains/routing-policy/routing-policy.resolver.js";
import { PrismaRoutingPolicyRepository } from "./domains/routing-policy/routing-policy.repository.js";
import { RoutingPolicyService } from "./domains/routing-policy/routing-policy.service.js";

import { typeDefs as decisionEngineTypeDefs } from "./domains/decision-engine/decision-engine.schema.js";
import { resolvers as decisionEngineResolvers } from "./domains/decision-engine/decision-engine.resolver.js";
import { DecisionEngineService } from "./domains/decision-engine/decision-engine.service.js";
import { MetricsService } from "./domains/metrics/metrics.service.js";
import { RuntimeService } from "./domains/runtime/runtime.service.js";

import { typeDefs as executionHistoryTypeDefs } from "./domains/execution-history/execution-history.schema.js";
import { resolvers as executionHistoryResolvers } from "./domains/execution-history/execution-history.resolver.js";
import { PrismaExecutionHistoryRepository } from "./domains/execution-history/execution-history.repository.js";
import { ExecutionHistoryService } from "./domains/execution-history/execution-history.service.js";

import { gatewayRouter } from "./domains/gateway/gateway.router.js";
import { cacheService } from "./shared/cache/cache.service.js";
import { metricsRegistry } from "./shared/metrics/prometheus.js";
import { parseApiKeys, requireApiKey } from "./shared/auth/api-key.middleware.js";

import { logger } from "./shared/logger/logger.js";

// Initialize repositories and services
const organizationRepository = new PrismaOrganizationRepository();
const organizationService = new OrganizationService(organizationRepository);

const applicationRepository = new PrismaApplicationRepository();
const applicationService = new ApplicationService(applicationRepository, organizationRepository);

const graphqlServiceRepository = new PrismaGraphQLServiceRepository();
const operationRepository = new PrismaOperationRepository();
const graphqlServiceService = new GraphQLServiceService(
  graphqlServiceRepository,
  applicationRepository,
  cacheService,
  operationRepository
);

const operationService = new OperationService(operationRepository, graphqlServiceRepository, cacheService);

const routingPolicyRepository = new PrismaRoutingPolicyRepository();
const routingPolicyService = new RoutingPolicyService(routingPolicyRepository, operationRepository, cacheService);

const executionHistoryRepository = new PrismaExecutionHistoryRepository();
const executionHistoryService = new ExecutionHistoryService(executionHistoryRepository);

const metricsService = new MetricsService();
const decisionEngineService = new DecisionEngineService(operationRepository, routingPolicyRepository, metricsService);
const runtimeService = new RuntimeService(decisionEngineService);

export interface GraphQLContext {
  organizationService: OrganizationService;
  applicationService: ApplicationService;
  graphqlServiceService: GraphQLServiceService;
  operationService: OperationService;
  routingPolicyService: RoutingPolicyService;
  decisionEngineService: DecisionEngineService;
  runtimeService: RuntimeService;
  executionHistoryService: ExecutionHistoryService;
}

// Merge typeDefs and resolvers
const typeDefs = [
  organizationTypeDefs,
  applicationTypeDefs,
  graphqlServiceTypeDefs,
  operationTypeDefs,
  routingPolicyTypeDefs,
  decisionEngineTypeDefs,
  executionHistoryTypeDefs,
];

const resolvers = {
  Query: {
    ...organizationResolvers.Query,
    ...applicationResolvers.Query,
    ...graphqlServiceResolvers.Query,
    ...operationResolvers.Query,
    ...routingPolicyResolvers.Query,
    ...executionHistoryResolvers.Query,
  },
  Mutation: {
    ...organizationResolvers.Mutation,
    ...applicationResolvers.Mutation,
    ...graphqlServiceResolvers.Mutation,
    ...operationResolvers.Mutation,
    ...routingPolicyResolvers.Mutation,
    ...decisionEngineResolvers.Mutation,
  },
};

// Create Apollo Server instance (management API)
export const server = new ApolloServer<GraphQLContext>({
  typeDefs,
  resolvers,
  formatError: (formattedError, error) => {
    const originalError = unwrapResolverError(error);
    if (originalError instanceof AppError) {
      return {
        message: originalError.message,
        statusCode: originalError.statusCode,
      };
    }
    return {
      message: formattedError.message,
      statusCode: 500,
    };
  },
});

// ─── Single HTTP server ──────────────────────────────────────────────────────
// Both the management API (/graphql) and the forwarding proxy (/gateway) are
// served from one Express app on PORT, matching docker-compose, nginx and the README.
export async function startServer() {
  await server.start();

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: "10mb" }));

  app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok" });
  });

  // GET /metrics — Prometheus scrape endpoint (not exposed through nginx)
  app.get("/metrics", async (_req, res) => {
    res.set("Content-Type", metricsRegistry.contentType);
    res.send(await metricsRegistry.metrics());
  });

  // API keys (comma-separated env vars). Unset = open access, with a startup warning.
  const managementAuth = requireApiKey({
    name: "management API",
    keys: parseApiKeys(process.env.MANAGEMENT_API_KEYS),
    allowBearer: true,
  });
  const gatewayAuth = requireApiKey({
    name: "gateway",
    keys: parseApiKeys(process.env.GATEWAY_API_KEYS),
  });

  // POST /gateway — accepts any named GraphQL operation and forwards it upstream
  app.use("/gateway", gatewayAuth, gatewayRouter);

  // /graphql — Apollo management API
  app.use(
    "/graphql",
    managementAuth,
    expressMiddleware(server, {
      context: async () => ({
        organizationService,
        applicationService,
        graphqlServiceService,
        operationService,
        routingPolicyService,
        decisionEngineService,
        runtimeService,
        executionHistoryService,
      }),
    })
  );

  const port = Number(process.env.PORT) || 4000;
  await new Promise<void>((resolve, reject) => {
    app.listen(port, (err?: Error) => (err ? reject(err) : resolve()));
  });

  logger.info(`🚀 Application started:`);
  logger.info(`   • GraphQL management API  →  http://localhost:${port}/graphql`);
  logger.info(`   • GraphQL forwarding proxy →  http://localhost:${port}/gateway`);
}
