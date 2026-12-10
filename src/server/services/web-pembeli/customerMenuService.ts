import type { ApiSchemas } from "@/types/api";
import { and, asc, eq, sql } from "drizzle-orm";
import { orm } from "../../db";
import {
  categories,
  optionGroups,
  optionItems,
  productOptionGroups,
  products,
  promos,
} from "../../db/schema";
import { SEED_MENU } from "../../lib/catalogFallback";
import {
  effectiveProductPrice,
  getMissingIngredientsForProduct,
  getRuntimeStore,
} from "../shared/runtimeStore";

function buildRuntimeMenu(): ApiSchemas["MenuResponse"] {
  const { products: runtimeProducts } = getRuntimeStore();
  return {
    categories: SEED_MENU.categories,
    option_groups: SEED_MENU.option_groups,
    products: runtimeProducts
      .filter((p) => !p.deleted_at)
      .map((p) => ({
        id: p.id,
        category_id: p.category_id,
        name: p.name,
        description: p.description,
        base_price: effectiveProductPrice(p),
        image_url: p.photo_url || null,
        available:
          p.is_available && getMissingIngredientsForProduct(p.id).length === 0,
        is_best_seller: p.is_best_seller,
        option_group_ids: p.option_group_ids,
      })),
    generated_at: new Date().toISOString(),
  };
}

function applyStockAvailability(
  menu: ApiSchemas["MenuResponse"],
): ApiSchemas["MenuResponse"] {
  const { products: runtimeProducts } = getRuntimeStore();
  const byId = new Map(runtimeProducts.map((p) => [p.id, p]));
  const dbIds = new Set(menu.products.map((p) => p.id));

  const merged = menu.products
    .filter((p) => !byId.get(p.id)?.deleted_at)
    .map((p) => {
      const rt = byId.get(p.id);
      return {
        ...p,
        name: rt ? rt.name : p.name,
        base_price: rt ? effectiveProductPrice(rt) : p.base_price,
        image_url: rt?.photo_url ? rt.photo_url : p.image_url,
        available:
          (rt ? rt.is_available : p.available) &&
          getMissingIngredientsForProduct(p.id).length === 0,
        is_best_seller: rt ? rt.is_best_seller : false,
      };
    });

  for (const rt of runtimeProducts) {
    if (!rt.deleted_at && !dbIds.has(rt.id)) {
      merged.push({
        id: rt.id,
        category_id: rt.category_id,
        name: rt.name,
        description: rt.description,
        base_price: effectiveProductPrice(rt),
        image_url: rt.photo_url || null,
        available:
          rt.is_available && getMissingIngredientsForProduct(rt.id).length === 0,
        is_best_seller: rt.is_best_seller,
        option_group_ids: rt.option_group_ids,
      });
    }
  }

  return {
    ...menu,
    products: merged,
    generated_at: new Date().toISOString(),
  };
}

export async function getV1Menu(): Promise<ApiSchemas["MenuResponse"]> {
  if (!process.env.DATABASE_URL) {
    return buildRuntimeMenu();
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
      return buildRuntimeMenu();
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
    return buildRuntimeMenu();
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
        .where(
          and(sql`UPPER(${promos.code}) = ${code}`, eq(promos.isActive, true)),
        )
        .limit(1);
      promo = rows[0] ?? null;
    } catch {
      promo = code === "SELA10" ? { discountType: "PERCENT", value: 10 } : null;
    }
  } else {
    const rtPromo = getRuntimeStore().promos.find(
      (p) => p.is_active && p.code.toUpperCase() === code,
    );
    if (rtPromo) {
      promo = { discountType: rtPromo.discount_type, value: rtPromo.value };
    }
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
