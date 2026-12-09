import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Pool } from "pg";

const __dirname = dirname(fileURLToPath(import.meta.url));

async function migrate() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL belum diatur di .env");
  }
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    const sql = readFileSync(join(__dirname, "schema.sql"), "utf8");
    await pool.query(sql);
    console.log("Migrasi database Kopi Kami selesai.");
  } finally {
    await pool.end();
  }
}

migrate().catch((error) => {
  console.error("Migrasi gagal:", error);
  process.exit(1);
});
