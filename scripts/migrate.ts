import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Pool } from "pg";

async function migrate() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const sql = readFileSync(join(process.cwd(), "db", "schema.sql"), "utf8");
  await pool.query(sql);
  await pool.end();
  console.log("Migrasi selesai.");
}

migrate().catch((error) => {
  console.error(error);
  process.exit(1);
});
