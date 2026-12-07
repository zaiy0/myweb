import { db as pool } from "@/lib/db";
import * as schema from "@/db/schema";
import { drizzle } from "drizzle-orm/node-postgres";

export const orm = drizzle(pool, { schema });
export { pool, schema };
