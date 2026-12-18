import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, Prisma } from "../../generated/prisma/client.js";

const databaseUrl =
  process.env.DATABASE_URL ||
  "postgresql://postgres:khushal3526@localhost:5432/spikeflow?schema=products";

// The product service keeps its tables in its own Postgres schema so that
// `prisma db push` here never touches the gateway's tables (and vice versa).
// The pg driver ignores `?schema=`, so pass it to the adapter explicitly.
const schema = new URL(databaseUrl).searchParams.get("schema") ?? "products";

const adapter = new PrismaPg({ connectionString: databaseUrl }, { schema });

export const prisma = new PrismaClient({ adapter });

export type DatabaseClient = PrismaClient | Prisma.TransactionClient;
