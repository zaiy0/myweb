import { randomUUID } from "node:crypto";
import type { ApiSchemas } from "@/types/api";
import { z } from "zod";
import { ApiException } from "../../lib/apiResponse";
import { hasPermission, type PosSession } from "../../lib/auth";
import { persistIngredientUpdate } from "../../repositories/dbPersistence";
import {
  getMissingIngredientsForProduct,
  getRuntimeStore,
  toIngredientView,
  type IngredientUnit,
  type StockLogRecord,
} from "../shared/runtimeStore";

export const createIngredientSchema = z.object({
  name: z.string().trim().min(1, "Isi nama bahan.").max(40),
  unit: z.enum(["g", "ml", "pcs", "kg", "buah"]),
  quantity: z.number().min(0, "Stok minimal 0."),
  low_threshold: z.number().min(0).optional(),
});

function assertPermission(session: PosSession | null, permission: string) {
  if (!session) throw new ApiException("unauthorized", "Belum login.", 401);
  if (!hasPermission(session, permission)) {
    throw new ApiException(
      "forbidden",
      "Peran kamu tidak memiliki izin ini.",
      403,
    );
  }
  return session;
}

export function getStockSnapshot(session: PosSession | null) {
  assertPermission(session, "stock.view");
  const { ingredients, products, stockLogs } = getRuntimeStore();

  const availability: ApiSchemas["MenuAvailability"][] = products
    .filter((p) => !p.deleted_at)
    .map((p) => {
      const missing = getMissingIngredientsForProduct(p.id);
      return {
        product_id: p.id,
        name: p.name,
        available: p.is_available && missing.length === 0,
        missing_ingredients: missing,
      };
    });

  return {
    ingredients: ingredients.map(toIngredientView),
    menu_availability: availability,
    movements: stockLogs.slice(0, 15),
  };
}

export async function adjustIngredientStock(
  session: PosSession | null,
  ingredientId: string,
  quantity: number,
  note = "",
) {
  const staff = assertPermission(session, "stock.edit");
  if (quantity < 0) {
    throw new ApiException(
      "validation_failed",
      "Stok bahan tidak boleh kurang dari 0.",
      400,
    );
  }
  const store = getRuntimeStore();
  const ing = store.ingredients.find((i) => i.id === ingredientId);
  if (!ing) throw new ApiException("not_found", "Bahan tidak ditemukan.", 404);

  const prev = ing.quantity;
  const next = Math.round(quantity * 100) / 100;
  const nowIso = new Date().toISOString();
  ing.quantity = next;
  if (next > ing.capacity) ing.capacity = next;
  ing.updated_at = nowIso;

  const log: StockLogRecord = {
    id: randomUUID(),
    ingredient_id: ing.id,
    ingredient_name: ing.name,
    unit: ing.unit,
    type: "count",
    previous_qty: prev,
    quantity: next,
    balance_after: next,
    by: staff.full_name,
    note,
    created_at: nowIso,
  };
  store.stockLogs.unshift(log);
  await persistIngredientUpdate(ing.id, ing.quantity);
  return toIngredientView(ing);
}

export async function markIngredientEmpty(
  session: PosSession | null,
  ingredientId: string,
) {
  const staff = assertPermission(session, "stock.edit");
  const store = getRuntimeStore();
  const ing = store.ingredients.find((i) => i.id === ingredientId);
  if (!ing) throw new ApiException("not_found", "Bahan tidak ditemukan.", 404);

  const prev = ing.quantity;
  const nowIso = new Date().toISOString();
  ing.quantity = 0;
  ing.updated_at = nowIso;

  store.stockLogs.unshift({
    id: randomUUID(),
    ingredient_id: ing.id,
    ingredient_name: ing.name,
    unit: ing.unit,
    type: "empty",
    previous_qty: prev,
    quantity: 0,
    balance_after: 0,
    by: staff.full_name,
    note: "",
    created_at: nowIso,
  });
  await persistIngredientUpdate(ing.id, 0);
  return toIngredientView(ing);
}

export function createNewIngredient(
  session: PosSession | null,
  input: {
    name: string;
    unit: IngredientUnit;
    quantity: number;
    low_threshold?: number;
  },
) {
  const staff = assertPermission(session, "stock.edit");
  if (input.quantity < 0) {
    throw new ApiException(
      "validation_failed",
      "Stok bahan tidak boleh kurang dari 0.",
      400,
    );
  }
  const store = getRuntimeStore();
  const exists = store.ingredients.some(
    (i) => i.name.toLowerCase() === input.name.toLowerCase(),
  );
  if (exists) {
    throw new ApiException(
      "conflict",
      "Bahan ini sudah ada. Gunakan Atur stok pada kartunya.",
      409,
    );
  }

  const nowIso = new Date().toISOString();
  const ing = {
    id: randomUUID(),
    key: `custom_${Date.now()}`,
    name: input.name,
    unit: input.unit,
    cost_per_unit: 0,
    quantity: input.quantity,
    capacity: Math.max(input.quantity, 1),
    low_threshold:
      input.low_threshold !== undefined
        ? input.low_threshold
        : Math.round(input.quantity * 0.2 * 100) / 100,
    updated_at: nowIso,
  };
  store.ingredients.push(ing);
  store.stockLogs.unshift({
    id: randomUUID(),
    ingredient_id: ing.id,
    ingredient_name: ing.name,
    unit: ing.unit,
    type: "created",
    quantity: input.quantity,
    balance_after: input.quantity,
    by: staff.full_name,
    note: "",
    created_at: nowIso,
  });
  return toIngredientView(ing);
}
