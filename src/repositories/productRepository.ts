import { db } from "@/lib/db";
import type { Category, MenuOption, Product } from "@/types";

interface ProductRow {
  id: number;
  category_id: number;
  name: string;
  description: string;
  base_price: number;
  is_featured: boolean;
  is_available: boolean;
}

const toProduct = (row: ProductRow): Product => ({
  id: row.id,
  categoryId: row.category_id,
  name: row.name,
  description: row.description,
  basePrice: row.base_price,
  isFeatured: row.is_featured,
  isAvailable: row.is_available,
});

export async function findAllCategories(): Promise<Category[]> {
  const { rows } = await db.query<Category>(
    "SELECT id, name FROM categories ORDER BY sort_order, id",
  );
  return rows;
}

export async function findAllProducts(): Promise<Product[]> {
  const { rows } = await db.query<ProductRow>(
    "SELECT * FROM products ORDER BY category_id, id",
  );
  return rows.map(toProduct);
}

export async function findProductsByIds(ids: number[]): Promise<Product[]> {
  const { rows } = await db.query<ProductRow>(
    "SELECT * FROM products WHERE id = ANY($1::int[])",
    [ids],
  );
  return rows.map(toProduct);
}

export async function setProductAvailability(
  id: number,
  isAvailable: boolean,
): Promise<void> {
  await db.query("UPDATE products SET is_available = $2 WHERE id = $1", [
    id,
    isAvailable,
  ]);
}

interface OptionRow {
  id: number;
  type: MenuOption["type"];
  name: string;
  extra_price: number;
}

const toOption = (row: OptionRow): MenuOption => ({
  id: row.id,
  type: row.type,
  name: row.name,
  extraPrice: row.extra_price,
});

export async function findAllOptions(): Promise<MenuOption[]> {
  const { rows } = await db.query<OptionRow>(
    "SELECT * FROM options ORDER BY type, id",
  );
  return rows.map(toOption);
}

export async function findOptionsByIds(ids: number[]): Promise<MenuOption[]> {
  const { rows } = await db.query<OptionRow>(
    "SELECT * FROM options WHERE id = ANY($1::int[])",
    [ids],
  );
  return rows.map(toOption);
}
