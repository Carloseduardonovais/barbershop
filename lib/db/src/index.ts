import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

const isLocal = /@(localhost|127\.0\.0\.1|helium)[:/]/.test(process.env.DATABASE_URL);

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  // Supabase/hosted Postgres require TLS; serverless → keep the pool small
  ssl: isLocal ? undefined : { rejectUnauthorized: false },
  max: Number(process.env.DB_POOL_MAX ?? 5),
});
export const db = drizzle(pool, { schema });

export * from "./schema";
