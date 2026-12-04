import { Pool, type PoolClient } from "pg";
import { PRODUCT_VISUALS, SEED_MENU } from "../src/lib/catalogFallback";

const DEFAULT_PROMOS = [
  { code: "SELA10", discountType: "PERCENT", value: 10 },
] as const;

async function seedCategories(client: PoolClient): Promise<void> {
  for (const category of SEED_MENU.categories) {
    await client.query(
      `INSERT INTO categories (id, name, sort_order)
       VALUES ($1, $2, $3)
       ON CONFLICT (name) DO NOTHING`,
      [category.id, category.name, category.sort_order ?? 0],
    );
  }
}

async function seedOptionGroups(client: PoolClient): Promise<void> {
  for (const [groupIndex, group] of SEED_MENU.option_groups.entries()) {
    await client.query(
      `INSERT INTO option_groups (id, name, type, is_required, sort_order)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (name) DO NOTHING`,
      [group.id, group.name, group.type, group.is_required ?? false, groupIndex],
    );

    for (const [itemIndex, item] of (group.items ?? []).entries()) {
      await client.query(
        `INSERT INTO option_items (id, group_id, label, price_delta, is_default, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (group_id, label) DO NOTHING`,
        [
          item.id,
          group.id,
          item.label,
          item.price_delta ?? 0,
          item.is_default ?? false,
          itemIndex,
        ],
      );
    }
  }
}

async function seedProducts(client: PoolClient): Promise<void> {
  for (const product of SEED_MENU.products) {
    const isFeatured = Boolean(PRODUCT_VISUALS[product.name]?.isFeatured);

    await client.query(
      `INSERT INTO products
         (id, category_id, name, description, base_price, is_featured, is_available)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (name) DO NOTHING`,
      [
        product.id,
        product.category_id,
        product.name,
        product.description ?? "",
        product.base_price,
        isFeatured,
        product.available,
      ],
    );

    for (const groupId of product.option_group_ids ?? []) {
      await client.query(
        `INSERT INTO product_option_groups (product_id, group_id)
         VALUES ($1, $2)
         ON CONFLICT DO NOTHING`,
        [product.id, groupId],
      );
    }
  }
}

async function seedPromos(client: PoolClient): Promise<void> {
  for (const promo of DEFAULT_PROMOS) {
    await client.query(
      `INSERT INTO promos (code, discount_type, value, is_active)
       VALUES ($1, $2, $3, TRUE)
       ON CONFLICT (code) DO NOTHING`,
      [promo.code, promo.discountType, promo.value],
    );
  }
}

async function seed(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL belum diatur di .env");
  }

  const pool = new Pool({ connectionString });
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await seedCategories(client);
    await seedOptionGroups(client);
    await seedProducts(client);
    await seedPromos(client);
    await client.query("COMMIT");
    console.log("Seed Kopi Kami selesai.");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((error) => {
  console.error("Seed gagal:", error);
  process.exit(1);
});
