import assert from "node:assert/strict";
import { test } from "node:test";
import { handleRequest, type Env } from "./index.ts";

const post = async (body: unknown, env?: Env, headers: Record<string, string> = {}) => {
  const response = await handleRequest(
    new Request("https://example.test/", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    env
  );
  return { status: response.status, body: (await response.json()) as any };
};

test("GetProducts returns the products", async () => {
  const { status, body } = await post({
    query: "query GetProducts { products { id name price stock } }",
    operationName: "GetProducts",
  });
  assert.equal(status, 200);
  assert.equal(body.errors, undefined);
  assert.equal(body.data.products.length, 5);
});

test("a single product is found by id, and a missing one is an error", async () => {
  const query = "query P($id: ID!) { product(id: $id) { name } }";
  const list = await post({ query: "{ products { id name } }" });
  const first = list.body.data.products[0];
  const found = await post({ query, variables: { id: first.id } });
  assert.equal(found.body.data.product.name, first.name);
  const missing = await post({ query, variables: { id: "nope" } });
  assert.match(missing.body.errors[0].message, /not found/);
});

test("writes are refused", async () => {
  const { body } = await post({ query: 'mutation { deleteProduct(id: "1") }' });
  assert.equal(body.errors[0].extensions.code, "READ_ONLY");
});

test("bad requests get a 400 with GraphQL errors", async () => {
  for (const bad of ["not json", "null", {}, { query: "{" }, { query: "{ nope }" }]) {
    const { status, body } = await post(bad);
    assert.equal(status, 400);
    assert.ok(body.errors[0].message);
  }
  const unknownName = await post({ query: "query A { products { id } }", operationName: "B" });
  assert.equal(unknownName.status, 400);
});

test("the token is required only when one is configured", async () => {
  const query = "{ products { id } }";
  const env = { AUTH_TOKEN: "test-token" };
  assert.equal((await post({ query }, env)).status, 401);
  assert.equal((await post({ query }, env, { authorization: "Bearer wrong" })).status, 401);
  assert.equal((await post({ query }, env, { authorization: "Bearer test-token" })).status, 200);
});

test("GET is refused", async () => {
  const response = await handleRequest(new Request("https://example.test/"));
  assert.equal(response.status, 405);
});
