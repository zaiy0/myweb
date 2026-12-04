import { SEED_MENU } from "@/lib/catalogFallback";
import { db } from "@/lib/db";
import { getMissingIngredientsForProduct } from "@/services/posStore";
import type { ApiSchemas } from "@/types/api";

interface CategoryRow {
  id: string;
  name: string;
  sort_order: number;
}

interface ProductRow {
  id: string;
  category_id: string;
  name: string;
  description: string;
  base_price: number;
  image_url: string | null;
  is_available: boolean;
}

interface OptionGroupRow {
  id: string;
  name: string;
  type: "single" | "multi";
  is_required: boolean;
}

interface OptionItemRow {
  id: string;
  group_id: string;
  label: string;
  price_delta: number;
  is_default: boolean;
}

interface ProductOptionRow {
  product_id: string;
  group_id: string;
}

interface PromoRow {
  code: string;
  discount_type: "PERCENT" | "FIXED";
  value: number;
}

function applyStockAvailability(
  menu: ApiSchemas["MenuResponse"],
): ApiSchemas["MenuResponse"] {
  return {
    ...menu,
    products: menu.products.map((p) => ({
      ...p,
      available:
        p.available && getMissingIngredientsForProduct(p.id).length === 0,
    })),
    generated_at: new Date().toISOString(),
  };
}

export async function getV1Menu(): Promise<ApiSchemas["MenuResponse"]> {
  if (!process.env.DATABASE_URL) {
    return applyStockAvailability(SEED_MENU);
  }

  try {
    const [cats, prods, groups, items, links] = await Promise.all([
      db.query<CategoryRow>(
        "SELECT id, name, sort_order FROM categories ORDER BY sort_order, name",
      ),
      db.query<ProductRow>(
        "SELECT id, category_id, name, description, base_price, image_url, is_available FROM products ORDER BY name",
      ),
      db.query<OptionGroupRow>(
        "SELECT id, name, type, is_required FROM option_groups ORDER BY sort_order, name",
      ),
      db.query<OptionItemRow>(
        "SELECT id, group_id, label, price_delta, is_default FROM option_items ORDER BY sort_order, label",
      ),
      db.query<ProductOptionRow>(
        "SELECT product_id, group_id FROM product_option_groups",
      ),
    ]);

    if (prods.rows.length === 0) {
      return applyStockAvailability(SEED_MENU);
    }

    const itemsByGroup = new Map<string, ApiSchemas["OptionItem"][]>();
    for (const item of items.rows) {
      const list = itemsByGroup.get(item.group_id) ?? [];
      list.push({
        id: item.id,
        label: item.label,
        price_delta: item.price_delta,
        is_default: item.is_default,
      });
      itemsByGroup.set(item.group_id, list);
    }

    const groupsByProduct = new Map<string, string[]>();
    for (const link of links.rows) {
      const list = groupsByProduct.get(link.product_id) ?? [];
      list.push(link.group_id);
      groupsByProduct.set(link.product_id, list);
    }

    return applyStockAvailability({
      categories: cats.rows,
      option_groups: groups.rows.map((g) => ({
        id: g.id,
        name: g.name,
        type: g.type,
        is_required: g.is_required,
        items: itemsByGroup.get(g.id) ?? [],
      })),
      products: prods.rows.map((p) => ({
        id: p.id,
        category_id: p.category_id,
        name: p.name,
        description: p.description,
        base_price: p.base_price,
        image_url: p.image_url,
        available: p.is_available,
        option_group_ids: groupsByProduct.get(p.id) ?? [],
      })),
    });
  } catch {
    return applyStockAvailability(SEED_MENU);
  }
}

export async function validateV1Promo(
  rawCode: string,
  subtotal: number,
): Promise<ApiSchemas["PromoValidateResponse"]> {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { valid: false, discount: 0, reason: "Kode promo kosong." };
  }

  let promo: PromoRow | null = null;
  if (process.env.DATABASE_URL) {
    try {
      const { rows } = await db.query<PromoRow>(
        "SELECT code, discount_type, value FROM promos WHERE UPPER(code) = $1 AND is_active",
        [code],
      );
      promo = rows[0] ?? null;
    } catch {
      promo = code === "SELA10" ? { code: "SELA10", discount_type: "PERCENT", value: 10 } : null;
    }
  } else if (code === "SELA10") {
    promo = { code: "SELA10", discount_type: "PERCENT", value: 10 };
  }

  if (!promo) {
    return { valid: false, discount: 0, reason: "Kode promo tidak valid." };
  }

  const rawDiscount =
    promo.discount_type === "PERCENT"
      ? Math.round((subtotal * promo.value) / 100)
      : promo.value;

  return {
    valid: true,
    discount: Math.min(rawDiscount, subtotal),
  };
}
