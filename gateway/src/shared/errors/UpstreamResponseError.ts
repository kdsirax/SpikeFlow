import { AppError } from "./AppError.js";

/**
 * Thrown when an upstream GraphQL service answers with a non-2xx status but a
 * valid GraphQL body. The gateway replies with the same status and body so the
 * client sees the upstream's real errors.
 */
export class UpstreamResponseError extends AppError {
  constructor(
    statusCode: number,
    public readonly body: Record<string, unknown>
  ) {
    super(`Upstream service responded with ${statusCode}`, statusCode);
  }
}
