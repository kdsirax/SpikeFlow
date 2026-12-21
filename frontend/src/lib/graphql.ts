// The browser talks to the dashboard's own /api/graphql route, which forwards
// to the gateway with the management API key (see app/api/graphql/route.ts).
const API_URL = "/api/graphql";

export interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{
    message: string;
    locations?: Array<{ line: number; column: number }>;
    path?: string[];
  }>;
}

export class GraphQLError extends Error {
  constructor(public errors: Array<{ message: string }>) {
    super(errors.map((e) => e.message).join(", "));
    this.name = "GraphQLError";
  }
}

/**
 * Executes a GraphQL query/mutation against the SpikeFlow management API.
 */
export async function graphqlRequest<T>(
  query: string,
  variables?: Record<string, unknown>
): Promise<T> {
  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      query,
      ...(variables !== undefined && { variables }),
    }),
    cache: "no-store",
  });

  if (res.status === 401) {
    throw new Error(
      "The management API rejected the dashboard's API key. Set MANAGEMENT_API_KEY on the dashboard to one of the gateway's MANAGEMENT_API_KEYS."
    );
  }

  if (!res.ok) {
    throw new Error(`HTTP Error: ${res.status} ${res.statusText}`);
  }

  const json: GraphQLResponse<T> = await res.json();

  if (json.errors && json.errors.length > 0) {
    throw new GraphQLError(json.errors);
  }

  if (!json.data) {
    throw new Error("No data returned from GraphQL server.");
  }

  return json.data;
}
