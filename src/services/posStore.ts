import { IDS, SEED_MENU } from "@/lib/catalogFallback";
import type { ApiOrderStatus, ApiOrderType, ApiPaymentMethod, ApiSchemas } from "@/types/api";

export type IngredientUnit = "g" | "ml" | "pcs" | "kg" | "buah";
export type StockStatus = "ok" | "low" | "out";

export interface IngredientRecord {
  id: string;
  key: string;
  name: string;
  unit: IngredientUnit;
  quantity: number;
  capacity: number;
  low_threshold: number;
  updated_at: string;
}

export interface StockLogRecord {
  id: string;
  ingredient_id: string;
  ingredient_name: string;
  unit: IngredientUnit;
  type: "in" | "count" | "empty" | "created" | "consumed";
  previous_qty?: number;
  quantity: number;
  balance_after: number;
  by: string;
  order_no?: string;
  note: string;
  created_at: string;
}

export interface UnifiedOrderLine {
  product_id: string;
  product_name: string;
  qty: number;
  options: { group_name?: string; option_label?: string; price_delta?: number }[];
  note: string;
  unit_price: number;
  line_total: number;
}

export interface UnifiedOrder {
  id: string;
  order_no: string;
  tracking_token: string;
  source: "web" | "pos";
  customer_name: string;
  customer_phone: string;
  order_type: ApiOrderType;
  table_no?: string;
  pickup_time?: string | null;
  note: string;
  status: ApiOrderStatus;
  payment_method: ApiPaymentMethod;
  payment_status: "pending" | "paid" | "failed" | "expired" | "refunded";
  cash_received?: number;
  change_due?: number;
  confirmed_by?: string;
  prepared_by?: string;
  cancel?: {
    reason: string;
    note?: string;
    by: string;
    at: string;
    refund_required: boolean;
  };
  subtotal: number;
  discount: number;
  total: number;
  items: UnifiedOrderLine[];
  created_at: string;
  paid_at: string | null;
  updated_at: string;
  completed_at?: string;
}

/** Resep takaran bahan per porsi produk (berdasarkan product_id). */
export const PRODUCT_RECIPES: Record<string, Record<string, number>> = {
  [IDS.p1]: { ko: 18, su: 150, ar: 25, es: 0.1, cu: 1 },
  [IDS.p2]: { ko: 18, es: 0.1, cu: 1 },
  [IDS.p3]: { ko: 18, su: 180, cu: 1 },
  [IDS.p4]: { ko: 18, su: 120, ck: 30, es: 0.2, cu: 1 },
  [IDS.p5]: { ma: 10, su: 180, es: 0.1, cu: 1 },
  [IDS.p6]: { te: 5, le: 0.5, gc: 20, es: 0.1, cu: 1 },
  [IDS.p7]: { cr: 1 },
  [IDS.p8]: { rt: 2, ck: 20 },
};

function createInitialIngredients(): IngredientRecord[] {
  const now = new Date().toISOString();
  const raw: [string, string, IngredientUnit, number, number, number][] = [
    ["ko", "Biji kopi", "g", 2400, 5000, 500],
    ["su", "Susu segar", "ml", 6000, 10000, 1500],
    ["ar", "Gula aren", "ml", 800, 2000, 300],
    ["gc", "Gula cair", "ml", 1200, 3000, 300],
    ["ma", "Bubuk matcha", "g", 80, 500, 100],
    ["ck", "Sirup cokelat", "ml", 0, 1500, 300],
    ["te", "Teh hitam", "g", 700, 1500, 200],
    ["le", "Lemon", "buah", 18, 40, 6],
    ["es", "Es batu", "kg", 14, 30, 4],
    ["cr", "Croissant", "pcs", 3, 24, 4],
    ["rt", "Roti tawar", "pcs", 24, 60, 6],
    ["bo", "Boba", "g", 900, 2000, 300],
    ["cu", "Gelas dan tutup", "pcs", 160, 400, 40],
  ];
  return raw.map(([key, name, unit, quantity, capacity, low_threshold], i) => ({
    id: `0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f05${String(i + 1).padStart(2, "0")}`,
    key,
    name,
    unit,
    quantity,
    capacity,
    low_threshold,
    updated_at: now,
  }));
}

interface SharedRuntimeStore {
  ingredients: IngredientRecord[];
  stockLogs: StockLogRecord[];
  orders: UnifiedOrder[];
  idempotency: Map<string, ApiSchemas["OrderCreated"]>;
  seq: number;
}

const globalForStore = globalThis as unknown as {
  __kopiKamiStore?: SharedRuntimeStore;
};

export function getSharedStore(): SharedRuntimeStore {
  if (!globalForStore.__kopiKamiStore) {
    globalForStore.__kopiKamiStore = {
      ingredients: createInitialIngredients(),
      stockLogs: [],
      orders: [],
      idempotency: new Map(),
      seq: 0,
    };
  }
  return globalForStore.__kopiKamiStore;
}

export function resetSharedStoreForTest(): void {
  globalForStore.__kopiKamiStore = {
    ingredients: createInitialIngredients(),
    stockLogs: [],
    orders: [],
    idempotency: new Map(),
    seq: 0,
  };
}

export function getIngredientStatus(ing: IngredientRecord): StockStatus {
  if (ing.quantity <= 0) return "out";
  if (ing.quantity <= ing.low_threshold) return "low";
  return "ok";
}

export function getMissingIngredientsForProduct(productId: string): string[] {
  const recipe = PRODUCT_RECIPES[productId];
  if (!recipe) return [];
  const { ingredients } = getSharedStore();
  const missing: string[] = [];
  for (const [key, need] of Object.entries(recipe)) {
    const ing = ingredients.find((i) => i.key === key);
    if (ing && ing.quantity < need) {
      missing.push(ing.name);
    }
  }
  return missing;
}

export function getMissingIngredientsForOrder(order: UnifiedOrder): string[] {
  const { ingredients } = getSharedStore();
  const totalNeed: Record<string, number> = {};
  for (const line of order.items) {
    const recipe = PRODUCT_RECIPES[line.product_id];
    if (!recipe) continue;
    for (const [key, qty] of Object.entries(recipe)) {
      totalNeed[key] = (totalNeed[key] ?? 0) + qty * line.qty;
    }
  }
  const missing: string[] = [];
  for (const [key, need] of Object.entries(totalNeed)) {
    const ing = ingredients.find((i) => i.key === key);
    if (ing && ing.quantity < need) {
      missing.push(ing.name);
    }
  }
  return missing;
}

export function getProductsUsingIngredient(ingredientKey: string): string[] {
  return SEED_MENU.products
    .filter((p) => Boolean(PRODUCT_RECIPES[p.id]?.[ingredientKey]))
    .map((p) => p.name);
}

export function toIngredientView(ing: IngredientRecord): ApiSchemas["Ingredient"] {
  return {
    id: ing.id,
    name: ing.name,
    unit: ing.unit,
    quantity: ing.quantity,
    capacity: ing.capacity,
    low_threshold: ing.low_threshold,
    status: getIngredientStatus(ing),
    used_by: getProductsUsingIngredient(ing.key),
    updated_at: ing.updated_at,
  };
}
