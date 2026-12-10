import { randomUUID } from "node:crypto";
import { z } from "zod";
import { ApiException } from "../../lib/apiResponse";
import {
  canAccessAdmin,
  hashSecret,
  isOwnerSession,
  verifySecret,
  type AdminRole,
  type AdminSession,
} from "../../lib/auth";
import { IDS } from "../../lib/catalogFallback";
import {
  persistIngredientUpdate,
  persistStaffUserInsert,
  persistStaffUserUpdate,
  persistWasteInsert,
  persistWasteStatus,
} from "../../repositories/dbPersistence";
import {
  computeRecipeCost,
  effectiveProductPrice,
  getRuntimeStore,
  resolveCategoryId,
  startOfDayMs,
  toAdminIngredient,
  toAdminProduct,
  toPublicUser,
  type AdminIngredientRecord,
  type AdminProductRecord,
  type AdminPromoRecord,
  type AdminSaleRecord,
  type AdminShiftRecord,
  type AdminUserPublic,
  type AdminWasteRecord,
  type IngredientUnit,
  type UnifiedProductRecord,
} from "../shared/runtimeStore";

function assertAdmin(session: AdminSession | null): AdminSession {
  if (!session) {
    throw new ApiException("unauthorized", "Silakan login terlebih dahulu.", 401);
  }
  if (!canAccessAdmin(session)) {
    throw new ApiException(
      "forbidden",
      "Akses ditolak. Halaman ini khusus Owner dan Manager (Head Barista).",
      403,
    );
  }
  return session;
}

function assertOwner(session: AdminSession | null): AdminSession {
  const s = assertAdmin(session);
  if (!isOwnerSession(s)) {
    throw new ApiException(
      "forbidden",
      "Hanya Owner yang dapat mengelola akun staf dan PIN.",
      403,
    );
  }
  return s;
}

export function recalculateProductCosts(ingredientId?: string): number {
  const store = getRuntimeStore();
  let updated = 0;
  for (const product of store.products) {
    if (
      !ingredientId ||
      product.recipe.some((r) => r.ingredient_id === ingredientId)
    ) {
      const nextCost = computeRecipeCost(store.ingredients, product.recipe);
      if (nextCost !== product.cost_price) {
        product.cost_price = nextCost;
        updated++;
      }
    }
  }
  return updated;
}

function getCombinedSales(): AdminSaleRecord[] {
  const store = getRuntimeStore();
  const liveSales: AdminSaleRecord[] = store.orders
    .filter((o) => o.status !== "pending_payment")
    .map((o) => {
      const items = o.items.map((it) => {
        const matched = store.products.find((p) => p.id === it.product_id);
        const costSnap = matched
          ? matched.cost_price
          : Math.round(it.unit_price * 0.4);
        return {
          product_id: it.product_id,
          name: it.product_name,
          qty: it.qty,
          price: it.unit_price,
          cost_snapshot: costSnap,
        };
      });
      return {
        id: o.order_no,
        ts: new Date(o.created_at).getTime(),
        cashier: o.confirmed_by ?? (o.source === "web" ? "Web Online" : "Kasir"),
        shift_id: o.shift_id ?? "",
        items,
        total: o.total,
        cogs: items.reduce((acc, i) => acc + i.cost_snapshot * i.qty, 0),
        pay_method: o.payment_method === "cash" ? "Cash" : "QRIS",
        status: o.status === "cancelled" ? "Void" : "Paid",
      };
    });

  return [...store.sales, ...liveSales];
}

/* ================= Auth ================= */
const LoginSchema = z.object({
  email: z.string().email("Email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
});

export function authenticateAdmin(raw: unknown): Omit<AdminSession, "exp"> {
  const { email, password } = LoginSchema.parse(raw);
  const normalized = email.trim().toLowerCase();
  const user = getRuntimeStore().users.find(
    (u) => u.email.toLowerCase() === normalized,
  );

  if (!user || !verifySecret(password, user.password_hash)) {
    throw new ApiException("unauthorized", "Email atau password salah.", 401);
  }
  if (!user.is_active) {
    throw new ApiException("forbidden", "Akun nonaktif. Hubungi Owner.", 403);
  }
  if (user.role === "barista" || user.role === "kasir") {
    throw new ApiException(
      "forbidden",
      "Peran kamu tidak punya akses ke halaman Admin. Gunakan layar Kasir/Barista (/pos).",
      403,
    );
  }

  return {
    user_id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    logged_in_at: new Date().toISOString(),
  };
}

/* ================= Dashboard ================= */
export interface AdminDashboardResponse {
  role: "owner" | "head_barista";
  updated_at: string;
  today_revenue: number;
  today_cogs: number;
  today_net_profit: number;
  today_margin_pct: number;
  today_transactions: number;
  month_revenue: number;
  total_ingredients: number;
  inventory_value: number;
  month_waste_cost: number;
  low_margin_products: { id: string; name: string; margin_pct: number }[];
  shifts_need_review_count: number;
  top_menu: { name: string; qty: number } | null;
  low_stock: AdminIngredientRecord[];
  lowest_stock: {
    id: string;
    name: string;
    unit: string;
    current_stock: number;
    min_stock: number;
    capacity: number;
    status: "ok" | "low" | "out";
  }[];
  pending_waste_count: number;
  sales_7_days: { date: string; label: string; revenue: number }[];
  sales_14_days: { date: string; label: string; revenue: number; cogs: number }[];
  category_sales_today: { category: string; revenue: number }[];
  recent_transactions: {
    id: string;
    ts: number;
    items_summary: string;
    total: number;
    profit: number;
    pay_method: "Cash" | "QRIS";
  }[];
  recent_waste: {
    id: string;
    ts: number;
    ingredient_name: string;
    unit: string;
    qty: number;
    reason: string;
    reported_by: string;
    cost: number;
    status: "pending" | "approved" | "rejected";
  }[];
}

export function getAdminDashboard(
  session: AdminSession | null,
): AdminDashboardResponse {
  const actor = assertAdmin(session);
  const store = getRuntimeStore();
  const allSales = getCombinedSales();
  const todayStart = startOfDayMs(0);
  const nowDate = new Date();
  const monthStart = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    1,
  ).getTime();
  const now = Date.now() + 1;

  const todayPaid = allSales.filter(
    (s) => s.status === "Paid" && s.ts >= todayStart && s.ts < now,
  );
  const todayRevenue = todayPaid.reduce((acc, s) => acc + s.total, 0);
  const todayCogs = todayPaid.reduce((acc, s) => acc + s.cogs, 0);
  const todayNetProfit = todayRevenue - todayCogs;

  const monthRevenue = allSales
    .filter((s) => s.status === "Paid" && s.ts >= monthStart && s.ts < now)
    .reduce((acc, s) => acc + s.total, 0);

  const counts = new Map<string, number>();
  const catMap = new Map<string, number>();
  for (const s of todayPaid) {
    for (const item of s.items) {
      counts.set(item.name, (counts.get(item.name) ?? 0) + item.qty);
      const matchedProd = store.products.find((p) => p.id === item.product_id);
      const cat = matchedProd?.category ?? "Kopi";
      catMap.set(cat, (catMap.get(cat) ?? 0) + item.price * item.qty);
    }
  }
  const topEntry = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];

  const sales14Days: {
    date: string;
    label: string;
    revenue: number;
    cogs: number;
  }[] = [];
  for (let i = 13; i >= 0; i--) {
    const from = startOfDayMs(i);
    const to = startOfDayMs(i - 1);
    const dayPaid = allSales.filter(
      (s) => s.status === "Paid" && s.ts >= from && s.ts < to,
    );
    const d = new Date(from);
    sales14Days.push({
      date: d.toISOString().slice(0, 10),
      label: `${d.getDate()}/${d.getMonth() + 1}`,
      revenue: dayPaid.reduce((acc, s) => acc + s.total, 0),
      cogs: dayPaid.reduce((acc, s) => acc + s.cogs, 0),
    });
  }

  const sales7Days = sales14Days.slice(-7).map((d) => ({
    date: d.date,
    label: new Date(d.date).toLocaleDateString("id-ID", { weekday: "short" }),
    revenue: d.revenue,
  }));

  const inventoryValue = Math.round(
    store.ingredients.reduce(
      (sum, i) => sum + i.quantity * i.cost_per_unit,
      0,
    ),
  );

  const ingById = new Map(store.ingredients.map((i) => [i.id, i]));
  const monthWasteCost = Math.round(
    store.waste
      .filter((w) => w.ts >= monthStart && w.status !== "rejected")
      .reduce((sum, w) => {
        const ing = ingById.get(w.ingredient_id);
        return sum + w.qty * (ing?.cost_per_unit ?? 0);
      }, 0),
  );

  const lowMarginProducts = store.products
    .filter((p) => !p.deleted_at)
    .map((p) => {
      const eff = effectiveProductPrice(p);
      const marginPct =
        eff > 0 ? Math.round(((eff - p.cost_price) / eff) * 1000) / 10 : 0;
      return { id: p.id, name: p.name, margin_pct: marginPct };
    })
    .filter((p) => p.margin_pct < 40)
    .sort((a, b) => a.margin_pct - b.margin_pct);

  const lowestStock = [...store.ingredients]
    .sort(
      (a, b) =>
        a.quantity / Math.max(a.capacity, 1) -
        b.quantity / Math.max(b.capacity, 1),
    )
    .slice(0, 5)
    .map((i) => ({
      id: i.id,
      name: i.name,
      unit: i.unit,
      current_stock: i.quantity,
      min_stock: i.low_threshold,
      capacity: Math.max(i.capacity, 1),
      status: (i.quantity <= 0
        ? "out"
        : i.quantity <= i.low_threshold
          ? "low"
          : "ok") as "ok" | "low" | "out",
    }));

  const shiftsNeedReviewCount = store.shifts.filter(
    (s) =>
      s.closed_at !== null &&
      s.physical_cash !== null &&
      Math.abs((s.physical_cash ?? 0) - s.expected_cash) > 0,
  ).length;

  const recentTransactions = [...allSales]
    .filter((s) => s.status === "Paid")
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 5)
    .map((s) => ({
      id: s.id,
      ts: s.ts,
      items_summary: s.items.map((x) => `${x.qty}× ${x.name}`).join(", "),
      total: s.total,
      profit: s.total - s.cogs,
      pay_method: s.pay_method,
    }));

  const recentWaste = [...store.waste]
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 4)
    .map((w) => {
      const ing = ingById.get(w.ingredient_id);
      return {
        id: w.id,
        ts: w.ts,
        ingredient_name: ing?.name ?? "Bahan",
        unit: ing?.unit ?? "",
        qty: w.qty,
        reason: w.reason,
        reported_by: w.reported_by,
        cost: Math.round(w.qty * (ing?.cost_per_unit ?? 0)),
        status: w.status,
      };
    });

  return {
    role: actor.role === "owner" ? "owner" : "head_barista",
    updated_at: new Date().toISOString(),
    today_revenue: todayRevenue,
    today_cogs: todayCogs,
    today_net_profit: todayNetProfit,
    today_margin_pct:
      todayRevenue > 0
        ? Math.round((todayNetProfit / todayRevenue) * 1000) / 10
        : 0,
    today_transactions: todayPaid.length,
    month_revenue: monthRevenue,
    total_ingredients: store.ingredients.length,
    inventory_value: inventoryValue,
    month_waste_cost: monthWasteCost,
    low_margin_products: lowMarginProducts,
    shifts_need_review_count: shiftsNeedReviewCount,
    top_menu: topEntry ? { name: topEntry[0], qty: topEntry[1] } : null,
    low_stock: store.ingredients
      .filter((i) => i.quantity <= i.low_threshold)
      .map(toAdminIngredient),
    lowest_stock: lowestStock,
    pending_waste_count: store.waste.filter((w) => w.status === "pending").length,
    sales_7_days: sales7Days,
    sales_14_days: sales14Days,
    category_sales_today: [...catMap.entries()].map(([category, revenue]) => ({
      category,
      revenue,
    })),
    recent_transactions: recentTransactions,
    recent_waste: recentWaste,
  };
}

/* ================= Products ================= */
const RecipeItemSchema = z.object({
  ingredient_id: z.string().min(1),
  qty: z.number().positive(),
});

const ProductUpsertSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Nama menu wajib diisi").max(80),
  category: z.string().trim().min(1).max(40).default("Kopi"),
  price: z.number().positive("Harga jual harus lebih dari 0"),
  photo_url: z.string().max(400_000).optional().default(""),
  is_best_seller: z.boolean().default(false),
  is_available: z.boolean().default(true),
  is_promo: z.boolean().default(false),
  discount_percent: z.number().min(0).max(99).default(0),
  recipe: z.array(RecipeItemSchema).default([]),
});

export function listAdminProducts(
  session: AdminSession | null,
): { products: AdminProductRecord[]; ingredients: AdminIngredientRecord[] } {
  assertAdmin(session);
  const store = getRuntimeStore();
  return {
    products: store.products.filter((p) => !p.deleted_at).map(toAdminProduct),
    ingredients: store.ingredients.map(toAdminIngredient),
  };
}

export function createAdminProduct(
  session: AdminSession | null,
  raw: unknown,
): AdminProductRecord {
  assertAdmin(session);
  const data = ProductUpsertSchema.parse(raw);
  if (
    data.is_promo &&
    (data.discount_percent <= 0 || data.discount_percent >= 100)
  ) {
    throw new ApiException(
      "validation_failed",
      "Diskon promo harus antara 1% dan 99%.",
      400,
    );
  }
  const store = getRuntimeStore();
  const categoryId = resolveCategoryId(data.category);
  const isFood = categoryId === IDS.catSnack;

  const product: UnifiedProductRecord = {
    id: randomUUID(),
    category_id: categoryId,
    category: data.category,
    name: data.name,
    description: "",
    price: Math.round(data.price),
    photo_url: data.photo_url ?? "",
    is_best_seller: data.is_best_seller,
    is_available: data.is_available,
    is_promo: data.is_promo,
    discount_percent: data.is_promo ? data.discount_percent : 0,
    option_group_ids: isFood ? [] : [IDS.grpSuhu, IDS.grpGula, IDS.grpTop],
    recipe: data.recipe,
    cost_price: computeRecipeCost(store.ingredients, data.recipe),
    deleted_at: null,
  };
  store.products.push(product);
  return toAdminProduct(product);
}

export function updateAdminProduct(
  session: AdminSession | null,
  id: string,
  raw: unknown,
): AdminProductRecord {
  assertAdmin(session);
  const data = ProductUpsertSchema.parse(raw);
  if (
    data.is_promo &&
    (data.discount_percent <= 0 || data.discount_percent >= 100)
  ) {
    throw new ApiException(
      "validation_failed",
      "Diskon promo harus antara 1% dan 99%.",
      400,
    );
  }
  const store = getRuntimeStore();
  const product = store.products.find((p) => p.id === id && !p.deleted_at);
  if (!product) {
    throw new ApiException("not_found", "Menu tidak ditemukan.", 404);
  }

  Object.assign(product, {
    category_id: resolveCategoryId(data.category),
    category: data.category,
    name: data.name,
    price: Math.round(data.price),
    photo_url: data.photo_url ?? product.photo_url,
    is_best_seller: data.is_best_seller,
    is_available: data.is_available,
    is_promo: data.is_promo,
    discount_percent: data.is_promo ? data.discount_percent : 0,
    recipe: data.recipe,
    cost_price: computeRecipeCost(store.ingredients, data.recipe),
  });
  return toAdminProduct(product);
}

export function softDeleteAdminProduct(
  session: AdminSession | null,
  id: string,
): { id: string; deleted_at: string } {
  assertAdmin(session);
  const store = getRuntimeStore();
  const product = store.products.find((p) => p.id === id && !p.deleted_at);
  if (!product) {
    throw new ApiException("not_found", "Menu tidak ditemukan.", 404);
  }
  product.deleted_at = new Date().toISOString();
  product.is_available = false;
  return { id: product.id, deleted_at: product.deleted_at };
}

/* ================= Inventory & Waste ================= */
const IngredientCreateSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Nama bahan wajib diisi").max(60),
  unit: z.string().trim().min(1, "Satuan wajib diisi").max(20),
  cost_per_unit: z.number().min(0),
  min_stock: z.number().min(0),
  current_stock: z.number().min(0).optional().default(0),
});

const AdjustStockSchema = z.object({
  ingredient_id: z.string().min(1),
  type: z.enum(["restock", "waste"]),
  qty: z.number().positive("Jumlah harus lebih dari 0"),
  total_price: z.number().min(0).optional(),
  reason: z.string().trim().max(160).optional(),
});

const ReviewWasteSchema = z.object({
  status: z.enum(["approved", "rejected"]),
});

function normalizeUnit(unit: string): IngredientUnit {
  const u = unit.trim().toLowerCase();
  if (
    u === "g" ||
    u === "ml" ||
    u === "pcs" ||
    u === "kg" ||
    u === "buah" ||
    u === "gram" ||
    u === "lembar"
  ) {
    return u;
  }
  return "pcs";
}

export function listAdminInventory(session: AdminSession | null): {
  ingredients: AdminIngredientRecord[];
  waste: (AdminWasteRecord & { ingredient_name: string; unit: string })[];
} {
  assertAdmin(session);
  const store = getRuntimeStore();
  return {
    ingredients: store.ingredients.map(toAdminIngredient),
    waste: [...store.waste]
      .sort((a, b) => b.ts - a.ts)
      .slice(0, 40)
      .map((w) => {
        const ing = store.ingredients.find((i) => i.id === w.ingredient_id);
        return {
          ...w,
          ingredient_name: ing?.name ?? "Bahan",
          unit: ing?.unit ?? "",
        };
      }),
  };
}

export function createAdminIngredient(
  session: AdminSession | null,
  raw: unknown,
): AdminIngredientRecord {
  const actor = assertAdmin(session);
  const data = IngredientCreateSchema.parse(raw);
  const store = getRuntimeStore();
  const nowIso = new Date().toISOString();
  const ing = {
    id: randomUUID(),
    key: `ing_${Date.now()}`,
    name: data.name,
    unit: normalizeUnit(data.unit),
    cost_per_unit: data.cost_per_unit,
    quantity: data.current_stock,
    capacity: Math.max(data.current_stock, data.min_stock * 3, 1),
    low_threshold: data.min_stock,
    updated_at: nowIso,
  };
  store.ingredients.push(ing);
  store.stockLogs.unshift({
    id: randomUUID(),
    ingredient_id: ing.id,
    ingredient_name: ing.name,
    unit: ing.unit,
    type: "created",
    quantity: ing.quantity,
    balance_after: ing.quantity,
    by: actor.name,
    note: "Ditambahkan via Admin",
    created_at: nowIso,
  });
  return toAdminIngredient(ing);
}

export async function updateAdminIngredient(
  session: AdminSession | null,
  id: string,
  raw: unknown,
): Promise<{ ingredient: AdminIngredientRecord; recalculated_products: number }> {
  assertAdmin(session);
  const data = IngredientCreateSchema.parse(raw);
  const store = getRuntimeStore();
  const ing = store.ingredients.find((i) => i.id === id);
  if (!ing) {
    throw new ApiException("not_found", "Bahan baku tidak ditemukan.", 404);
  }
  const oldCost = ing.cost_per_unit;
  ing.name = data.name;
  ing.unit = normalizeUnit(data.unit);
  ing.cost_per_unit = data.cost_per_unit;
  ing.low_threshold = data.min_stock;
  ing.updated_at = new Date().toISOString();

  const recalculated =
    oldCost !== ing.cost_per_unit ? recalculateProductCosts(ing.id) : 0;
  await persistIngredientUpdate(ing.id, ing.quantity, ing.cost_per_unit);

  return {
    ingredient: toAdminIngredient(ing),
    recalculated_products: recalculated,
  };
}

export async function adjustAdminIngredient(
  session: AdminSession | null,
  raw: unknown,
): Promise<{
  ingredient: AdminIngredientRecord;
  recalculated_products: number;
  waste?: AdminWasteRecord;
}> {
  const user = assertAdmin(session);
  const data = AdjustStockSchema.parse(raw);
  const store = getRuntimeStore();
  const ing = store.ingredients.find((i) => i.id === data.ingredient_id);
  if (!ing) {
    throw new ApiException("not_found", "Bahan baku tidak ditemukan.", 404);
  }

  const nowIso = new Date().toISOString();
  if (data.type === "restock") {
    let recalculated = 0;
    const prev = ing.quantity;
    if (data.total_price && data.total_price > 0) {
      const nextStock = ing.quantity + data.qty;
      ing.cost_per_unit =
        (ing.quantity * ing.cost_per_unit + data.total_price) / nextStock;
      recalculated = recalculateProductCosts(ing.id);
    }
    ing.quantity = Math.round((ing.quantity + data.qty) * 100) / 100;
    if (ing.quantity > ing.capacity) ing.capacity = ing.quantity;
    ing.updated_at = nowIso;
    store.stockLogs.unshift({
      id: randomUUID(),
      ingredient_id: ing.id,
      ingredient_name: ing.name,
      unit: ing.unit,
      type: "in",
      previous_qty: prev,
      quantity: data.qty,
      balance_after: ing.quantity,
      by: user.name,
      note: "Restock via Admin",
      created_at: nowIso,
    });
    await persistIngredientUpdate(ing.id, ing.quantity, ing.cost_per_unit);
    return {
      ingredient: toAdminIngredient(ing),
      recalculated_products: recalculated,
    };
  }

  if (!data.reason) {
    throw new ApiException(
      "validation_failed",
      "Alasan barang rusak (waste) wajib diisi.",
      400,
    );
  }
  if (data.qty > ing.quantity) {
    throw new ApiException(
      "validation_failed",
      `Jumlah melebihi sisa stok (${ing.quantity} ${ing.unit}).`,
      400,
    );
  }

  const prev = ing.quantity;
  ing.quantity = Math.max(0, Math.round((ing.quantity - data.qty) * 100) / 100);
  ing.updated_at = nowIso;
  store.stockLogs.unshift({
    id: randomUUID(),
    ingredient_id: ing.id,
    ingredient_name: ing.name,
    unit: ing.unit,
    type: "waste",
    previous_qty: prev,
    quantity: -data.qty,
    balance_after: ing.quantity,
    by: user.name,
    note: data.reason,
    created_at: nowIso,
  });

  const wasteRecord: AdminWasteRecord = {
    id: randomUUID(),
    ts: Date.now(),
    reported_by: user.name,
    ingredient_id: ing.id,
    qty: data.qty,
    reason: data.reason,
    status: "approved",
  };
  store.waste.push(wasteRecord);
  await persistIngredientUpdate(ing.id, ing.quantity);
  await persistWasteInsert(wasteRecord);
  return {
    ingredient: toAdminIngredient(ing),
    recalculated_products: 0,
    waste: wasteRecord,
  };
}

export async function reviewAdminWaste(
  session: AdminSession | null,
  wasteId: string,
  raw: unknown,
): Promise<AdminWasteRecord> {
  const actor = assertAdmin(session);
  const { status } = ReviewWasteSchema.parse(raw);
  const store = getRuntimeStore();
  const w = store.waste.find((x) => x.id === wasteId);
  if (!w) {
    throw new ApiException("not_found", "Laporan waste tidak ditemukan.", 404);
  }
  if (w.status !== "pending") {
    throw new ApiException("conflict", "Laporan waste sudah diproses.", 409);
  }
  if (status === "approved") {
    const ing = store.ingredients.find((i) => i.id === w.ingredient_id);
    if (ing && w.qty > ing.quantity) {
      throw new ApiException(
        "validation_failed",
        `Stok ${ing.name} tidak cukup (${ing.quantity} ${ing.unit}).`,
        400,
      );
    }
    if (ing) {
      const prev = ing.quantity;
      const nowIso = new Date().toISOString();
      ing.quantity = Math.max(0, Math.round((ing.quantity - w.qty) * 100) / 100);
      ing.updated_at = nowIso;
      store.stockLogs.unshift({
        id: randomUUID(),
        ingredient_id: ing.id,
        ingredient_name: ing.name,
        unit: ing.unit,
        type: "waste",
        previous_qty: prev,
        quantity: -w.qty,
        balance_after: ing.quantity,
        by: actor.name,
        note: `Waste disetujui: ${w.reason}`,
        created_at: nowIso,
      });
      await persistIngredientUpdate(ing.id, ing.quantity);
    }
  }
  w.status = status;
  await persistWasteStatus(w.id, status);
  return w;
}

/* ================= Reports & Shifts ================= */
export type ReportRange = "today" | "week" | "month";

function resolveRange(
  rangeParam?: string | null,
  from?: string | null,
  to?: string | null,
): [number, number] {
  if (from && to) {
    const f = Date.parse(from);
    const t = Date.parse(to);
    if (!Number.isNaN(f) && !Number.isNaN(t)) return [f, t];
  }
  const now = Date.now() + 1;
  if (rangeParam === "week") {
    const d = new Date();
    return [startOfDayMs((d.getDay() + 6) % 7), now];
  }
  if (rangeParam === "month") {
    const d = new Date();
    return [new Date(d.getFullYear(), d.getMonth(), 1).getTime(), now];
  }
  return [startOfDayMs(0), now];
}

export interface AdminSalesReportResponse {
  range: ReportRange;
  revenue: number;
  cogs: number;
  net_profit: number;
  margin_pct: number;
  paid_count: number;
  daily: { date: string; label: string; revenue: number }[];
  sales: AdminSaleRecord[];
}

export function getAdminSalesReport(
  session: AdminSession | null,
  rangeParam?: string | null,
  from?: string | null,
  to?: string | null,
): AdminSalesReportResponse {
  assertAdmin(session);
  const r: ReportRange =
    rangeParam === "week" || rangeParam === "month" ? rangeParam : "today";
  const [start, end] = resolveRange(r, from, to);

  const all = getCombinedSales()
    .filter((s) => s.ts >= start && s.ts < end)
    .sort((a, b) => b.ts - a.ts);
  const paid = all.filter((s) => s.status === "Paid");

  const revenue = paid.reduce((acc, s) => acc + s.total, 0);
  const cogs = paid.reduce((acc, s) => acc + s.cogs, 0);
  const netProfit = revenue - cogs;

  const byDay = new Map<string, number>();
  for (const s of paid) {
    const d = new Date(s.ts);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    byDay.set(key, (byDay.get(key) ?? 0) + s.total);
  }
  const daily = [...byDay.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, rev]) => ({
      date,
      label: `${date.slice(8)}/${date.slice(5, 7)}`,
      revenue: rev,
    }));

  return {
    range: r,
    revenue,
    cogs,
    net_profit: netProfit,
    margin_pct: revenue > 0 ? Math.round((netProfit / revenue) * 1000) / 10 : 0,
    paid_count: paid.length,
    daily,
    sales: all,
  };
}

export interface AdminShiftAuditView extends AdminShiftRecord {
  diff: number | null;
}

export function getAdminShiftsReport(
  session: AdminSession | null,
  rangeParam?: string | null,
  from?: string | null,
  to?: string | null,
): { shifts: AdminShiftAuditView[]; minus_count: number } {
  assertAdmin(session);
  const r: ReportRange =
    rangeParam === "week" || rangeParam === "month" ? rangeParam : "today";
  const [start, end] = resolveRange(r, from, to);

  const store = getRuntimeStore();
  const allSales = getCombinedSales();

  const list = store.shifts
    .filter((s) => s.opened_at >= start && s.opened_at < end)
    .sort((a, b) => b.opened_at - a.opened_at)
    .map((sh) => {
      const expected = sh.closed_at
        ? sh.expected_cash
        : sh.opening_cash +
          allSales
            .filter(
              (s) =>
                s.shift_id === sh.id &&
                s.pay_method === "Cash" &&
                s.status === "Paid",
            )
            .reduce((acc, s) => acc + s.total, 0);
      const diff =
        sh.closed_at && sh.physical_cash !== null
          ? sh.physical_cash - expected
          : null;
      return { ...sh, expected_cash: expected, diff };
    });

  return {
    shifts: list,
    minus_count: list.filter((s) => s.diff !== null && s.diff < 0).length,
  };
}

/* ================= Users & PIN (Owner only — 2 role Web Admin: Owner & Head Barista) ================= */
const UserCreateSchema = z.object({
  name: z.string().trim().min(1, "Nama wajib diisi").max(60),
  email: z.string().trim().email("Email tidak valid"),
  role: z.enum(["owner", "head_barista"]),
  is_active: z.boolean().default(true),
  password: z.string().min(6, "Password minimal 6 karakter"),
  pin: z.string().regex(/^\d{6}$/, "PIN harus tepat 6 digit angka"),
});

const UserUpdateSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1, "Nama wajib diisi").max(60),
  email: z.string().trim().email("Email tidak valid"),
  role: z.enum(["owner", "head_barista"]),
  is_active: z.boolean(),
  password: z
    .string()
    .min(6, "Password minimal 6 karakter")
    .optional()
    .or(z.literal("")),
  pin: z
    .string()
    .regex(/^\d{6}$/, "PIN harus tepat 6 digit angka")
    .optional()
    .or(z.literal("")),
});

export function listAdminUsers(session: AdminSession | null): AdminUserPublic[] {
  assertOwner(session);
  return getRuntimeStore()
    .users.filter((u) => u.role === "owner" || u.role === "head_barista")
    .map(toPublicUser);
}

export async function createAdminUser(
  session: AdminSession | null,
  raw: unknown,
): Promise<AdminUserPublic> {
  assertOwner(session);
  const data = UserCreateSchema.parse(raw);
  const store = getRuntimeStore();
  const normalized = data.email.toLowerCase();

  if (store.users.some((u) => u.email.toLowerCase() === normalized)) {
    throw new ApiException("conflict", "Email sudah dipakai.", 409);
  }

  const user = {
    id: randomUUID(),
    name: data.name,
    email: normalized,
    role: data.role as AdminRole,
    is_active: data.is_active,
    password_hash: hashSecret(data.password),
    pin_hash: hashSecret(data.pin),
    created_at: new Date().toISOString(),
  };
  store.users.push(user);
  await persistStaffUserInsert(user);
  return toPublicUser(user);
}

export async function updateAdminUser(
  session: AdminSession | null,
  raw: unknown,
): Promise<AdminUserPublic> {
  const actor = assertOwner(session);
  const data = UserUpdateSchema.parse(raw);
  const store = getRuntimeStore();
  const user = store.users.find((u) => u.id === data.id);
  if (!user) {
    throw new ApiException("not_found", "Pengguna tidak ditemukan.", 404);
  }

  const normalized = data.email.toLowerCase();
  if (
    store.users.some(
      (u) => u.email.toLowerCase() === normalized && u.id !== user.id,
    )
  ) {
    throw new ApiException("conflict", "Email sudah dipakai.", 409);
  }
  if (user.id === actor.user_id && !data.is_active) {
    throw new ApiException(
      "validation_failed",
      "Tidak bisa menonaktifkan akunmu sendiri.",
      400,
    );
  }
  if (user.id === actor.user_id && data.role !== "owner") {
    throw new ApiException(
      "validation_failed",
      "Tidak bisa menurunkan role akunmu sendiri.",
      400,
    );
  }

  user.name = data.name;
  user.email = normalized;
  user.role = data.role;
  user.is_active = data.is_active;
  if (data.password) user.password_hash = hashSecret(data.password);
  if (data.pin) user.pin_hash = hashSecret(data.pin);

  await persistStaffUserUpdate(user);
  return toPublicUser(user);
}

/* ================= Promos ================= */
const PromoUpsertSchema = z.object({
  id: z.string().optional(),
  code: z
    .string()
    .trim()
    .min(3, "Kode promo minimal 3 karakter")
    .max(30)
    .transform((v) => v.toUpperCase()),
  discount_type: z.enum(["PERCENT", "FIXED"]),
  value: z.number().int().positive("Nilai diskon harus lebih dari 0"),
  is_active: z.boolean().default(true),
});

export function listAdminPromos(session: AdminSession | null): {
  promos: AdminPromoRecord[];
  promo_products: AdminProductRecord[];
} {
  assertAdmin(session);
  const store = getRuntimeStore();
  return {
    promos: [...store.promos],
    promo_products: store.products
      .filter((p) => !p.deleted_at && p.is_promo)
      .map(toAdminProduct),
  };
}

export function createAdminPromo(
  session: AdminSession | null,
  raw: unknown,
): AdminPromoRecord {
  assertAdmin(session);
  const data = PromoUpsertSchema.parse(raw);
  if (data.discount_type === "PERCENT" && data.value > 99) {
    throw new ApiException(
      "validation_failed",
      "Diskon persen maksimal 99%.",
      400,
    );
  }
  const store = getRuntimeStore();
  if (store.promos.some((p) => p.code.toUpperCase() === data.code)) {
    throw new ApiException("conflict", "Kode promo sudah ada.", 409);
  }
  const record: AdminPromoRecord = {
    id: randomUUID(),
    code: data.code,
    discount_type: data.discount_type,
    value: data.value,
    is_active: data.is_active,
  };
  store.promos.push(record);
  return record;
}

export function updateAdminPromo(
  session: AdminSession | null,
  raw: unknown,
): AdminPromoRecord {
  assertAdmin(session);
  const data = PromoUpsertSchema.parse(raw);
  if (!data.id) {
    throw new ApiException("validation_failed", "ID promo wajib diisi.", 400);
  }
  if (data.discount_type === "PERCENT" && data.value > 99) {
    throw new ApiException(
      "validation_failed",
      "Diskon persen maksimal 99%.",
      400,
    );
  }
  const store = getRuntimeStore();
  const promo = store.promos.find((p) => p.id === data.id);
  if (!promo) {
    throw new ApiException("not_found", "Promo tidak ditemukan.", 404);
  }
  if (
    store.promos.some(
      (p) => p.code.toUpperCase() === data.code && p.id !== promo.id,
    )
  ) {
    throw new ApiException("conflict", "Kode promo sudah dipakai.", 409);
  }
  promo.code = data.code;
  promo.discount_type = data.discount_type;
  promo.value = data.value;
  promo.is_active = data.is_active;
  return promo;
}

export { effectiveProductPrice };
