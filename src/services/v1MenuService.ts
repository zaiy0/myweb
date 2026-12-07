import { orm } from "@/db";
import {
  categories,
  optionGroups,
  optionItems,
  productOptionGroups,
  products,
  promos,
} from "@/db/schema";
import { SEED_MENU } from "@/lib/catalogFallback";
import { getMissingIngredientsForProduct } from "@/services/posStore";
import type { ApiSchemas } from "@/types/api";
import { and, asc, eq, sql } from "drizzle-orm";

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
      orm
        .select()
        .from(categories)
        .orderBy(asc(categories.sortOrder), asc(categories.name)),
      orm.select().from(products).orderBy(asc(products.name)),
      orm
        .select()
        .from(optionGroups)
        .orderBy(asc(optionGroups.sortOrder), asc(optionGroups.name)),
      orm
        .select()
        .from(optionItems)
        .orderBy(asc(optionItems.sortOrder), asc(optionItems.label)),
      orm.select().from(productOptionGroups),
    ]);

    if (prods.length === 0) {
      return applyStockAvailability(SEED_MENU);
    }

    const itemsByGroup = new Map<string, ApiSchemas["OptionItem"][]>();
    for (const item of items) {
      const list = itemsByGroup.get(item.groupId) ?? [];
      list.push({
        id: item.id,
        label: item.label,
        price_delta: item.priceDelta,
        is_default: item.isDefault,
      });
      itemsByGroup.set(item.groupId, list);
    }

    const groupsByProduct = new Map<string, string[]>();
    for (const link of links) {
      const list = groupsByProduct.get(link.productId) ?? [];
      list.push(link.groupId);
      groupsByProduct.set(link.productId, list);
    }

    return applyStockAvailability({
      categories: cats.map((c) => ({
        id: c.id,
        name: c.name,
        sort_order: c.sortOrder,
      })),
      option_groups: groups.map((g) => ({
        id: g.id,
        name: g.name,
        type: g.type,
        is_required: g.isRequired,
        items: itemsByGroup.get(g.id) ?? [],
      })),
      products: prods.map((p) => ({
        id: p.id,
        category_id: p.categoryId,
        name: p.name,
        description: p.description,
        base_price: p.basePrice,
        image_url: p.imageUrl,
        available: p.isAvailable,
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

  let promo: { discountType: "PERCENT" | "FIXED"; value: number } | null = null;
  if (process.env.DATABASE_URL) {
    try {
      const rows = await orm
        .select({
          discountType: promos.discountType,
          value: promos.value,
        })
        .from(promos)
        .where(and(sql`UPPER(${promos.code}) = ${code}`, eq(promos.isActive, true)))
        .limit(1);
      promo = rows[0] ?? null;
    } catch {
      promo = code === "SELA10" ? { discountType: "PERCENT", value: 10 } : null;
    }
  } else if (code === "SELA10") {
    promo = { discountType: "PERCENT", value: 10 };
  }

  if (!promo) {
    return { valid: false, discount: 0, reason: "Kode promo tidak valid." };
  }

  const rawDiscount =
    promo.discountType === "PERCENT"
      ? Math.round((subtotal * promo.value) / 100)
      : promo.value;

  return {
    valid: true,
    discount: Math.min(rawDiscount, subtotal),
  };
}
