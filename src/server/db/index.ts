import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as { kopiKamiPool?: Pool };

export const pool =
  globalForDb.kopiKamiPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.kopiKamiPool = pool;
}

export const orm = drizzle(pool, { schema });
export { schema };
