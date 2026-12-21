/**
 * KubernetesRuntimeExecutor tests against a local HTTP stand-in for a
 * Kubernetes Service (no cluster needed).
 * Run: npx tsx src/test.kubernetes.ts
 */
import http from "node:http";
import { KubernetesRuntimeExecutor } from "./domains/runtime/kubernetes.executor.js";
import { RuntimeExecutorService } from "./domains/runtime/runtime-executor.service.js";
import { Runtime } from "./domains/routing-policy/routing-policy.types.js";

let passed = 0;
let total = 0;
function assert(condition: boolean, name: string): void {
  total++;
  if (!condition) {
    console.error(`❌ [FAIL] ${name}`);
    throw new Error(`Test failed: ${name}`);
  }
  passed++;
  console.log(`✅ [PASS] ${name}`);
}

async function run(): Promise<void> {
  let lastAuth: string | undefined;
  let lastTraceparent: string | undefined;
  const cluster = http.createServer((req, res) => {
    lastAuth = req.headers.authorization;
    lastTraceparent = req.headers.traceparent as string | undefined;
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const { operationName } = JSON.parse(body) as { operationName?: string };
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ data: { pod: "products-7d9f-abc", operationName } }));
    });
  });
  await new Promise<void>((resolve) => cluster.listen(9702, resolve));
  const URL = "http://localhost:9702/graphql";

  // Forwarding
  const executor = new KubernetesRuntimeExecutor({ authToken: "cluster-token" });
  const result = await executor.execute({
    query: "query GetProducts { products { id } }",
    operationName: "GetProducts",
    kubernetesUrl: URL,
  });
  assert((result.data as any)?.pod === "products-7d9f-abc", "Forwards to the Kubernetes Service URL and returns its data");
  assert((result.data as any)?.operationName === "GetProducts", "Sends the operation name upstream");
  assert(lastAuth === "Bearer cluster-token", "Sends the configured bearer token");
  assert(lastTraceparent === undefined, "No traceparent is invented when tracing is off");

  // Missing endpoint
  let missingStatus = 0;
  try {
    await executor.execute({ query: "query X { x }", operationName: "X" });
  } catch (err) {
    missingStatus = (err as { statusCode?: number }).statusCode ?? 0;
  }
  assert(missingStatus === 502, "Missing kubernetesUrl fails with 502");

  // Unreachable cluster
  let downStatus = 0;
  try {
    await new KubernetesRuntimeExecutor().execute({
      query: "query X { x }",
      operationName: "X",
      kubernetesUrl: "http://localhost:9703/graphql",
    });
  } catch (err) {
    downStatus = (err as { statusCode?: number }).statusCode ?? 0;
  }
  assert(downStatus === 502, "Unreachable Kubernetes Service fails with 502");

  // Registered by default
  const registry = new RuntimeExecutorService();
  assert(registry.hasExecutor(Runtime.KUBERNETES), "RuntimeExecutorService registers KUBERNETES by default");
  const viaRegistry = await registry.execute({
    query: "query GetProducts { products { id } }",
    operationName: "GetProducts",
    kubernetesUrl: URL,
    decision: { runtime: Runtime.KUBERNETES, reason: "test" } as any,
  });
  assert((viaRegistry.data as any)?.pod === "products-7d9f-abc", "Registry dispatches a KUBERNETES decision to the Kubernetes executor");

  await new Promise((resolve) => cluster.close(resolve));
  console.log("\n=======================================================");
  console.log(`🎉 All ${passed}/${total} Kubernetes Tests Passed Successfully!`);
  console.log("=======================================================\n");
}

run().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
