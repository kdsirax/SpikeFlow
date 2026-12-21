import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { logger } from "../logger/logger.js";

/** Parses a comma-separated list of keys from an environment variable. */
export function parseApiKeys(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter((k) => k.length > 0);
}

function digest(value: string): Buffer {
  return crypto.createHash("sha256").update(value).digest();
}

/** Constant-time check of `candidate` against every allowed key. */
export function isValidApiKey(candidate: string, allowed: readonly string[]): boolean {
  const candidateDigest = digest(candidate);
  let match = false;
  for (const key of allowed) {
    // Compare fixed-length digests so neither content nor length leaks through timing.
    if (crypto.timingSafeEqual(candidateDigest, digest(key))) match = true;
  }
  return match;
}

/** Reads the key from `x-api-key`, or from `Authorization: Bearer <key>` when allowed. */
function extractKey(req: Request, allowBearer: boolean): string | undefined {
  const header = req.headers["x-api-key"];
  if (typeof header === "string" && header.length > 0) return header;
  if (allowBearer) {
    const auth = req.headers.authorization;
    if (auth?.startsWith("Bearer ")) return auth.slice("Bearer ".length).trim();
  }
  return undefined;
}

export interface ApiKeyAuthOptions {
  /** Name used in logs, e.g. "management API". */
  name: string;
  /** Allowed keys. An empty list disables the check (open access). */
  keys: readonly string[];
  /**
   * Also accept `Authorization: Bearer`. Off for the gateway, where the
   * Authorization header may belong to the upstream service.
   */
  allowBearer?: boolean;
}

/**
 * Express middleware requiring a valid API key. With no keys configured it lets
 * every request through and logs a warning once at startup.
 */
export function requireApiKey(options: ApiKeyAuthOptions) {
  const { name, keys, allowBearer = false } = options;

  if (keys.length === 0) {
    logger.warn(`No API keys configured for the ${name}; it is open to anyone who can reach it`);
    return (_req: Request, _res: Response, next: NextFunction) => next();
  }

  logger.info({ keys: keys.length }, `API key auth enabled for the ${name}`);

  return (req: Request, res: Response, next: NextFunction) => {
    // CORS preflight carries no credentials.
    if (req.method === "OPTIONS") return next();

    const key = extractKey(req, allowBearer);
    if (key && isValidApiKey(key, keys)) return next();

    res
      .status(401)
      .set("WWW-Authenticate", 'ApiKey header="x-api-key"')
      .json({
        errors: [
          {
            message: key ? "Invalid API key" : "Missing API key. Send it in the x-api-key header.",
            extensions: { code: "UNAUTHENTICATED" },
          },
        ],
      });
  };
}
