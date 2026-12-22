import { GraphQLError, buildSchema, execute, getOperationAST, parse, validate } from "graphql";
// Shared with the Docker product service, so both copies always expose the same API.
import { typeDefs } from "../../product-service/src/domains/product/product.schema.ts";
// A snapshot of the product table. The database runs inside Docker on a private
// network, so a cloud function cannot read it.
import products from "./products.json" with { type: "json" };

export interface Env {
  /** Optional secret. When set, callers must send it as `Authorization: Bearer <token>`. */
  AUTH_TOKEN?: string;
}

// Built once per running copy of the function, then reused by every request it handles.
const schema = buildSchema(typeDefs);

const readOnly = () => {
  throw new GraphQLError("The serverless product service is read-only.", {
    extensions: { code: "READ_ONLY" },
  });
};

const rootValue = {
  products: () => products,
  product: ({ id }: { id: string }) => {
    const product = products.find((p) => p.id === id);
    if (!product) {
      throw new GraphQLError(`Product not found with ID: ${id}`, {
        extensions: { code: "NotFoundError", statusCode: 404 },
      });
    }
    return product;
  },
  createProduct: readOnly,
  updateProduct: readOnly,
  deleteProduct: readOnly,
};

function errorResponse(status: number, errors: readonly GraphQLError[]): Response {
  return Response.json({ errors }, { status });
}

export async function handleRequest(request: Request, env: Env = {}): Promise<Response> {
  if (env.AUTH_TOKEN && request.headers.get("authorization") !== `Bearer ${env.AUTH_TOKEN}`) {
    return errorResponse(401, [new GraphQLError("Unauthorized")]);
  }
  if (request.method !== "POST") {
    return errorResponse(405, [new GraphQLError("Send GraphQL requests with POST.")]);
  }

  let body: { query?: unknown; variables?: unknown; operationName?: unknown } | null;
  try {
    body = await request.json();
  } catch {
    return errorResponse(400, [new GraphQLError("The request body must be JSON.")]);
  }
  if (typeof body?.query !== "string") {
    return errorResponse(400, [new GraphQLError('The request body needs a "query" string.')]);
  }

  let document;
  try {
    document = parse(body.query);
  } catch (error) {
    return errorResponse(400, [error as GraphQLError]);
  }
  const validationErrors = validate(schema, document);
  if (validationErrors.length > 0) {
    return errorResponse(400, validationErrors);
  }

  const operationName = typeof body.operationName === "string" ? body.operationName : undefined;
  if (!getOperationAST(document, operationName)) {
    return errorResponse(400, [new GraphQLError("Could not tell which operation to run.")]);
  }

  const result = await execute({
    schema,
    document,
    rootValue,
    variableValues: (body.variables ?? {}) as Record<string, unknown>,
    ...(operationName !== undefined && { operationName }),
  });
  return Response.json(result);
}

export default { fetch: handleRequest };
