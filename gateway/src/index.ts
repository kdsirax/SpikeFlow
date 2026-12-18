import { initTracing } from "./shared/tracing/tracing.js";
import { connectRedis } from "./shared/cache/redis.js";
import { startServer } from "./app.js";
import { logger } from "./shared/logger/logger.js";

async function bootstrap() {
  // 0. OpenTelemetry (no-op unless OTEL_EXPORTER_OTLP_ENDPOINT is set)
  initTracing();

  // 1. Connect to Redis before starting any server
  await connectRedis();

  // 2. Start the HTTP server: /graphql (management API) + /gateway (proxy) on PORT
  await startServer();
}

bootstrap().catch((err) => {
  logger.error(err, "Failed to bootstrap application");
  process.exit(1);
});