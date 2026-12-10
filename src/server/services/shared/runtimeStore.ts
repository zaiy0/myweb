import type {
  ApiOrderStatus,
  ApiOrderType,
  ApiPaymentMethod,
  ApiSchemas,
} from "@/types/api";
import { hashSecret, type AdminRole } from "../../lib/auth";
import { IDS, SEED_MENU } from "../../lib/catalogFallback";

export type IngredientUnit =
  | "g"
  | "ml"
  | "pcs"
  | "kg"
  | "buah"
  | "gram"
  | "lembar";
export type StockStatus = "ok" | "low" | "out";

export interface IngredientRecord {
  id: string;
  key: string;
  name: string;
  unit: IngredientUnit;
  cost_per_unit: number;
  quantity: number;
  capacity: number;
  low_threshold: number;
  updated_at: string;
}

export interface ProductRecipeItem {
  ingredient_id: string;
  qty: number;
}

export interface UnifiedProductRecord {
  id: string;
  category_id: string;
  category: string;
  name: string;
  description: string;
  price: number;
  photo_url: string;
  is_best_seller: boolean;
  is_available: boolean;
  is_promo: boolean;
  discount_percent: number;
  option_group_ids: string[];
  recipe: ProductRecipeItem[];
  cost_price: number;
  deleted_at: string | null;
}

export interface StockLogRecord {
  id: string;
  ingredient_id: string;
  ingredient_name: string;
  unit: IngredientUnit;
  type: "in" | "count" | "empty" | "created" | "consumed" | "waste";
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
  shift_id?: string | null;
  idempotency_key?: string | null;
  idempotency_hash?: string | null;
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

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  is_active: boolean;
  password_hash: string;
  pin_hash: string;
  created_at: string;
}

export interface AdminUserPublic {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  is_active: boolean;
  created_at: string;
}

export interface AdminIngredientRecord {
  id: string;
  name: string;
  unit: string;
  cost_per_unit: number;
  current_stock: number;
  min_stock: number;
}

export interface AdminProductRecord {
  id: string;
  name: string;
  category: string;
  price: number;
  photo_url: string;
  is_best_seller: boolean;
  is_available: boolean;
  is_promo: boolean;
  discount_percent: number;
  recipe: ProductRecipeItem[];
  cost_price: number;
  deleted_at: string | null;
}

export interface AdminSaleItem {
  product_id: string;
  name: string;
  qty: number;
  price: number;
  cost_snapshot: number;
}

export interface AdminSaleRecord {
  id: string;
  ts: number;
  cashier: string;
  shift_id: string;
  items: AdminSaleItem[];
  total: number;
  cogs: number;
  pay_method: "Cash" | "QRIS";
  status: "Paid" | "Void";
}

export interface AdminShiftRecord {
  id: string;
  cashier_id: string;
  cashier: string;
  opened_at: number;
  closed_at: number | null;
  opening_cash: number;
  expected_cash: number;
  physical_cash: number | null;
  cash_diff: number | null;
  note: string;
}

export interface AdminWasteRecord {
  id: string;
  ts: number;
  reported_by: string;
  ingredient_id: string;
  qty: number;
  reason: string;
  status: "pending" | "approved" | "rejected";
}

export interface IdempotencyEntry {
  hash: string;
  response: unknown;
}

export interface AdminPromoRecord {
  id: string;
  code: string;
  discount_type: "PERCENT" | "FIXED";
  value: number;
  is_active: boolean;
}

export interface RuntimeStore {
  hydrated: boolean;
  ingredients: IngredientRecord[];
  products: UnifiedProductRecord[];
  stockLogs: StockLogRecord[];
  orders: UnifiedOrder[];
  idempotency: Map<string, IdempotencyEntry>;
  seq: number;
  users: AdminUserRecord[];
  sales: AdminSaleRecord[];
  shifts: AdminShiftRecord[];
  waste: AdminWasteRecord[];
  promos: AdminPromoRecord[];
}

export function effectiveProductPrice(
  p: Pick<UnifiedProductRecord, "price" | "is_promo" | "discount_percent">,
): number {
  if (!p.is_promo || p.discount_percent <= 0) return p.price;
  return Math.round((p.price * (1 - p.discount_percent / 100)) / 100) * 100;
}

export function computeRecipeCost(
  ingredients: IngredientRecord[],
  recipe: ProductRecipeItem[],
): number {
  return Math.round(
    recipe.reduce((acc, item) => {
      const ing = ingredients.find((i) => i.id === item.ingredient_id);
      return acc + item.qty * (ing ? ing.cost_per_unit : 0);
    }, 0),
  );
}

const SEED_INGREDIENT_RAW: [
  string,
  string,
  IngredientUnit,
  number,
  number,
  number,
  number,
][] = [
  ["ko", "Biji kopi", "g", 260, 2400, 5000, 500],
  ["su", "Susu segar", "ml", 18, 6000, 10000, 1500],
  ["ar", "Gula aren", "ml", 25, 800, 2000, 300],
  ["gc", "Gula cair", "ml", 15, 1200, 3000, 300],
  ["ma", "Bubuk matcha", "g", 600, 80, 500, 100],
  ["ck", "Sirup cokelat", "ml", 40, 0, 1500, 300],
  ["te", "Teh hitam", "g", 80, 700, 1500, 200],
  ["le", "Lemon", "buah", 2500, 18, 40, 6],
  ["es", "Es batu", "kg", 3000, 14, 30, 4],
  ["cr", "Croissant", "pcs", 9000, 3, 24, 4],
  ["rt", "Roti tawar", "pcs", 1100, 24, 60, 6],
  ["bo", "Boba", "g", 50, 900, 2000, 300],
  ["cu", "Gelas dan tutup", "pcs", 900, 160, 400, 40],
];

const SEED_RECIPES_BY_KEY: Record<string, Record<string, number>> = {
  [IDS.p1]: { ko: 18, su: 150, ar: 25, es: 0.1, cu: 1 },
  [IDS.p2]: { ko: 18, es: 0.1, cu: 1 },
  [IDS.p3]: { ko: 18, su: 180, cu: 1 },
  [IDS.p4]: { ko: 18, su: 120, ck: 30, es: 0.2, cu: 1 },
  [IDS.p5]: { ma: 10, su: 180, es: 0.1, cu: 1 },
  [IDS.p6]: { te: 5, le: 0.5, gc: 20, es: 0.1, cu: 1 },
  [IDS.p7]: { cr: 1 },
  [IDS.p8]: { rt: 2, ck: 20 },
};

const BEST_SELLER_IDS = new Set<string>([IDS.p1, IDS.p5]);

export function startOfDayMs(daysAgo = 0): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return d.getTime();
}

function createInitialIngredients(): IngredientRecord[] {
  const now = new Date().toISOString();
  return SEED_INGREDIENT_RAW.map(
    ([key, name, unit, cost_per_unit, quantity, capacity, low_threshold], i) => ({
      id: `0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f05${String(i + 1).padStart(2, "0")}`,
      key,
      name,
      unit,
      cost_per_unit,
      quantity,
      capacity,
      low_threshold,
      updated_at: now,
    }),
  );
}

function createInitialProducts(
  ingredients: IngredientRecord[],
): UnifiedProductRecord[] {
  const ingIdByKey = new Map(ingredients.map((i) => [i.key, i.id]));
  const catNameById = new Map(
    SEED_MENU.categories.map((c) => [c.id ?? "", c.name ?? "Kopi"]),
  );

  return SEED_MENU.products.map((p) => {
    const rawRec = SEED_RECIPES_BY_KEY[p.id] ?? {};
    const recipe: ProductRecipeItem[] = Object.entries(rawRec)
      .map(([key, qty]) => {
        const ingredient_id = ingIdByKey.get(key);
        return ingredient_id ? { ingredient_id, qty } : null;
      })
      .filter((x): x is ProductRecipeItem => x !== null);

    const categoryId = p.category_id ?? IDS.catKopi;
    return {
      id: p.id,
      category_id: categoryId,
      category: catNameById.get(categoryId) ?? "Kopi",
      name: p.name,
      description: p.description ?? "",
      price: p.base_price,
      photo_url: p.image_url ?? "",
      is_best_seller: BEST_SELLER_IDS.has(p.id),
      is_available: p.available,
      is_promo: false,
      discount_percent: 0,
      option_group_ids: p.option_group_ids ?? [],
      recipe,
      cost_price: computeRecipeCost(ingredients, recipe),
      deleted_at: null,
    };
  });
}

function createInitialUsers(): AdminUserRecord[] {
  const now = new Date().toISOString();
  return [
    {
      id: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0901",
      name: "Budi Hartono",
      email: "owner@kopikami.id",
      role: "owner",
      is_active: true,
      password_hash: hashSecret("password123"),
      pin_hash: hashSecret("123456"),
      created_at: now,
    },
    {
      id: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0902",
      name: "Tika Wulandari",
      email: "head@kopikami.id",
      role: "head_barista",
      is_active: true,
      password_hash: hashSecret("password123"),
      pin_hash: hashSecret("654321"),
      created_at: now,
    },
    {
      id: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0903",
      name: "Dimas Pratama",
      email: "barista@kopikami.id",
      role: "barista",
      is_active: true,
      password_hash: hashSecret("password123"),
      pin_hash: hashSecret("111111"),
      created_at: now,
    },
    {
      id: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0904",
      name: "Rina Kasir",
      email: "kasir@kopikami.id",
      role: "kasir",
      is_active: true,
      password_hash: hashSecret("password123"),
      pin_hash: hashSecret("222222"),
      created_at: now,
    },
  ];
}

function createFreshStore(): RuntimeStore {
  const ingredients = createInitialIngredients();
  const products = createInitialProducts(ingredients);
  const ingMatcha = ingredients.find((i) => i.key === "ma")?.id ?? ingredients[0].id;
  const ingMilk = ingredients.find((i) => i.key === "su")?.id ?? ingredients[0].id;

  return {
    hydrated: false,
    ingredients,
    products,
    stockLogs: [],
    orders: [],
    idempotency: new Map(),
    seq: 0,
    users: createInitialUsers(),
    sales: [],
    shifts: [],
    waste: [
      {
        id: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0801",
        ts: Date.now() - 2 * 3600_000,
        reported_by: "Dimas Pratama",
        ingredient_id: ingMilk,
        qty: 200,
        reason: "Susu tumpah saat steaming",
        status: "pending",
      },
      {
        id: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0802",
        ts: Date.now() - 5 * 3600_000,
        reported_by: "Dimas Pratama",
        ingredient_id: ingMatcha,
        qty: 10,
        reason: "Bubuk matcha menggumpal",
        status: "pending",
      },
    ],
    promos: [
      {
        id: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0701",
        code: "SELA10",
        discount_type: "PERCENT",
        value: 10,
        is_active: true,
      },
      {
        id: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0702",
        code: "KOPIMINGGU",
        discount_type: "FIXED",
        value: 5000,
        is_active: false,
      },
    ],
  };
}

const globalForStore = globalThis as unknown as {
  __kopiKamiApiStore?: RuntimeStore;
};

export function getRuntimeStore(): RuntimeStore {
  if (!globalForStore.__kopiKamiApiStore) {
    globalForStore.__kopiKamiApiStore = createFreshStore();
  }
  return globalForStore.__kopiKamiApiStore;
}

export function resetRuntimeStoreForTest(): void {
  globalForStore.__kopiKamiApiStore = createFreshStore();
}

export function resolveCategoryId(categoryName: string): string {
  const lower = categoryName.trim().toLowerCase();
  const matched = SEED_MENU.categories.find(
    (c) => (c.name ?? "").toLowerCase() === lower,
  );
  if (matched?.id) return matched.id;
  if (lower.includes("makan") || lower.includes("snack") || lower.includes("roti")) {
    return IDS.catSnack;
  }
  if (lower.includes("non") || lower.includes("teh") || lower.includes("matcha")) {
    return IDS.catNonKopi;
  }
  return IDS.catKopi;
}

export function getIngredientStatus(ing: IngredientRecord): StockStatus {
  if (ing.quantity <= 0) return "out";
  if (ing.quantity <= ing.low_threshold) return "low";
  return "ok";
}

export function getMissingIngredientsForProduct(productId: string): string[] {
  const { ingredients, products } = getRuntimeStore();
  const product = products.find((p) => p.id === productId);
  if (!product || product.recipe.length === 0) return [];
  const missing: string[] = [];
  for (const item of product.recipe) {
    const ing = ingredients.find((i) => i.id === item.ingredient_id);
    if (ing && ing.quantity < item.qty) {
      missing.push(ing.name);
    }
  }
  return missing;
}

export function getMissingIngredientsForOrder(order: UnifiedOrder): string[] {
  const { ingredients, products } = getRuntimeStore();
  const totalNeed = new Map<string, number>();
  for (const line of order.items) {
    const product = products.find((p) => p.id === line.product_id);
    if (!product) continue;
    for (const item of product.recipe) {
      totalNeed.set(
        item.ingredient_id,
        (totalNeed.get(item.ingredient_id) ?? 0) + item.qty * line.qty,
      );
    }
  }
  const missing: string[] = [];
  for (const [ingId, need] of totalNeed.entries()) {
    const ing = ingredients.find((i) => i.id === ingId);
    if (ing && ing.quantity < need) {
      missing.push(ing.name);
    }
  }
  return missing;
}

export function getProductsUsingIngredient(ingredientId: string): string[] {
  const { products } = getRuntimeStore();
  return products
    .filter(
      (p) =>
        !p.deleted_at &&
        p.recipe.some((r) => r.ingredient_id === ingredientId),
    )
    .map((p) => p.name);
}

export function toIngredientView(ing: IngredientRecord): ApiSchemas["Ingredient"] {
  const unit: ApiSchemas["Ingredient"]["unit"] =
    ing.unit === "gram"
      ? "g"
      : ing.unit === "lembar"
        ? "pcs"
        : ing.unit;
  return {
    id: ing.id,
    name: ing.name,
    unit,
    quantity: ing.quantity,
    capacity: ing.capacity,
    low_threshold: ing.low_threshold,
    status: getIngredientStatus(ing),
    used_by: getProductsUsingIngredient(ing.id),
    updated_at: ing.updated_at,
  };
}

export function toPublicUser(u: AdminUserRecord): AdminUserPublic {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    is_active: u.is_active,
    created_at: u.created_at,
  };
}

export function toAdminIngredient(i: IngredientRecord): AdminIngredientRecord {
  return {
    id: i.id,
    name: i.name,
    unit: i.unit,
    cost_per_unit: i.cost_per_unit,
    current_stock: i.quantity,
    min_stock: i.low_threshold,
  };
}

export function toAdminProduct(p: UnifiedProductRecord): AdminProductRecord {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    price: p.price,
    photo_url: p.photo_url,
    is_best_seller: p.is_best_seller,
    is_available: p.is_available,
    is_promo: p.is_promo,
    discount_percent: p.discount_percent,
    recipe: p.recipe,
    cost_price: p.cost_price,
    deleted_at: p.deleted_at,
  };
}
