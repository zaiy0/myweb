import { Pool } from "pg";

const categories = ["Kopi", "Non-Kopi", "Snack"];

// [kategori, nama, deskripsi, harga, favorit]
const products: [string, string, string, number, boolean][] = [
  ["Kopi", "Kopi Susu Sela", "Espresso, susu segar, dan gula aren.", 22000, true],
  ["Kopi", "Americano", "Espresso dengan air, segar dan bersih.", 18000, false],
  ["Kopi", "Cappuccino", "Espresso, susu, dan foam tebal.", 24000, false],
  ["Kopi", "Caramel Latte", "Latte lembut dengan sirup karamel.", 26000, true],
  ["Non-Kopi", "Matcha Latte", "Matcha pekat dengan susu.", 25000, true],
  ["Non-Kopi", "Cokelat Dingin", "Cokelat pekat yang menyegarkan.", 23000, false],
  ["Non-Kopi", "Teh Lemon", "Teh segar dengan perasan lemon.", 16000, false],
  ["Snack", "Roti Bakar Cokelat", "Roti bakar renyah dengan selai cokelat.", 15000, false],
  ["Snack", "Croissant", "Croissant mentega, hangat dari oven.", 20000, false],
];

// [tipe, nama, harga tambahan]
const options: [string, string, number][] = [
  ["TEMPERATURE", "Dingin", 0],
  ["TEMPERATURE", "Panas", 0],
  ["SUGAR", "Tanpa gula", 0],
  ["SUGAR", "Sedikit", 0],
  ["SUGAR", "Normal", 0],
  ["TOPPING", "Boba", 5000],
  ["TOPPING", "Extra shot", 6000],
  ["TOPPING", "Whipped cream", 4000],
];

async function seed() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });

  for (const [index, name] of categories.entries()) {
    await pool.query(
      "INSERT INTO categories (name, sort_order) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING",
      [name, index],
    );
  }

  for (const [category, name, description, price, featured] of products) {
    await pool.query(
      `INSERT INTO products (category_id, name, description, base_price, is_featured)
       SELECT id, $2, $3, $4, $5 FROM categories WHERE name = $1
       ON CONFLICT (name) DO NOTHING`,
      [category, name, description, price, featured],
    );
  }

  for (const [type, name, extraPrice] of options) {
    await pool.query(
      "INSERT INTO options (type, name, extra_price) VALUES ($1, $2, $3) ON CONFLICT (type, name) DO NOTHING",
      [type, name, extraPrice],
    );
  }

  await pool.query(
    `INSERT INTO promos (code, discount_type, value) VALUES ('SELA10', 'PERCENT', 10)
     ON CONFLICT (code) DO NOTHING`,
  );

  await pool.end();
  console.log("Seed selesai.");
}

seed().catch((error) => {
  console.error(error);
  process.exit(1);
});
