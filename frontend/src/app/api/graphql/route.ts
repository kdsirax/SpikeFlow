/**
 * Server-side proxy to the SpikeFlow management API.
 *
 * The browser posts GraphQL here; this handler forwards it to the gateway and
 * adds the management API key, so the key never reaches the browser.
 *
 * Env (server-only):
 *   SPIKEFLOW_API_URL   management endpoint, e.g. http://spikeflow:4000/graphql
 *   MANAGEMENT_API_KEY  one of the keys in the gateway's MANAGEMENT_API_KEYS
 */
const API_URL =
  process.env.SPIKEFLOW_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:4000/graphql";

const MAX_BODY_BYTES = 1_000_000;

export async function POST(request: Request): Promise<Response> {
  const body = await request.text();
  if (body.length > MAX_BODY_BYTES) {
    return Response.json({ errors: [{ message: "Request body too large" }] }, { status: 413 });
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  const apiKey = process.env.MANAGEMENT_API_KEY;
  if (apiKey) headers["x-api-key"] = apiKey;

  try {
    const upstream = await fetch(API_URL, {
      method: "POST",
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: { "Content-Type": upstream.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return Response.json(
      { errors: [{ message: "SpikeFlow management API is unreachable" }] },
      { status: 502 }
    );
  }
}
