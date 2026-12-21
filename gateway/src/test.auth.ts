/**
 * API key authentication tests (no database or Redis needed).
 * Run: npx tsx src/test.auth.ts
 */
import express from "express";
import type { Server } from "node:http";
import { parseApiKeys, isValidApiKey, requireApiKey } from "./shared/auth/api-key.middleware.js";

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

async function listen(app: express.Express, port: number): Promise<Server> {
  return new Promise((resolve) => {
    const server = app.listen(port, () => resolve(server));
  });
}

async function run(): Promise<void> {
  // ── Helpers ────────────────────────────────────────────────────────────────
  assert(
    JSON.stringify(parseApiKeys(" a , b,,c ")) === JSON.stringify(["a", "b", "c"]),
    "parseApiKeys trims and drops empty entries"
  );
  assert(parseApiKeys(undefined).length === 0, "parseApiKeys handles an unset variable");
  assert(isValidApiKey("k2", ["k1", "k2"]), "isValidApiKey accepts any configured key");
  assert(!isValidApiKey("k3", ["k1", "k2"]), "isValidApiKey rejects unknown keys");
  assert(!isValidApiKey("k", ["k1"]), "isValidApiKey rejects a prefix of a key");

  // ── Middleware ─────────────────────────────────────────────────────────────
  const app = express();
  app.use("/mgmt", requireApiKey({ name: "management", keys: ["secret-1", "secret-2"], allowBearer: true }), (_req, res) => {
    res.json({ ok: true });
  });
  app.use("/gw", requireApiKey({ name: "gateway", keys: ["gw-key"] }), (_req, res) => {
    res.json({ ok: true });
  });
  app.use("/open", requireApiKey({ name: "open", keys: [] }), (_req, res) => {
    res.json({ ok: true });
  });
  const server = await listen(app, 9701);
  const base = "http://localhost:9701";
  const post = (path: string, headers: Record<string, string> = {}) =>
    fetch(base + path, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: "{}" });

  const missing = await post("/mgmt");
  const missingBody = (await missing.json()) as { errors: Array<{ message: string; extensions: { code: string } }> };
  assert(missing.status === 401, "Missing key returns 401");
  assert(missingBody.errors[0]?.extensions.code === "UNAUTHENTICATED", "401 body is a GraphQL-style UNAUTHENTICATED error");

  assert((await post("/mgmt", { "x-api-key": "wrong" })).status === 401, "Wrong key returns 401");
  assert((await post("/mgmt", { "x-api-key": "secret-2" })).status === 200, "Valid x-api-key is accepted");
  assert((await post("/mgmt", { authorization: "Bearer secret-1" })).status === 200, "Valid Bearer token is accepted on the management API");
  assert((await post("/gw", { authorization: "Bearer gw-key" })).status === 401, "Gateway ignores Authorization (it may belong to the upstream)");
  assert((await post("/gw", { "x-api-key": "gw-key" })).status === 200, "Gateway accepts a valid x-api-key");
  assert((await post("/open")).status === 200, "No configured keys leaves the route open");
  const preflight = await fetch(base + "/mgmt", { method: "OPTIONS" });
  assert(preflight.status !== 401, "CORS preflight is not blocked");

  await new Promise((resolve) => server.close(resolve));

  console.log("\n=======================================================");
  console.log(`🎉 All ${passed}/${total} Auth Tests Passed Successfully!`);
  console.log("=======================================================\n");
}

run().catch((err) => {
  console.error("Test execution failed:", err);
  process.exit(1);
});
