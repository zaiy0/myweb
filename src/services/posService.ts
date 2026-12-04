import { randomBytes, randomUUID } from "node:crypto";
import { ApiException } from "@/lib/apiResponse";
import { SEED_MENU } from "@/lib/catalogFallback";
import { db } from "@/lib/db";
import { hasPermission, type PosSession } from "@/lib/googleAuth";
import {
  getMissingIngredientsForOrder,
  getMissingIngredientsForProduct,
  getSharedStore,
  PRODUCT_RECIPES,
  toIngredientView,
  type IngredientUnit,
  type StockLogRecord,
  type UnifiedOrder,
} from "@/services/posStore";
import { formatOrderNo, priceOrderItems } from "@/services/v1OrderService";
import type { ApiSchemas } from "@/types/api";
import { z } from "zod";

export const walkInOrderSchema = z.object({
  customer_name: z.string().trim().max(80).optional(),
  order_type: z.enum(["pickup", "dine_in"]),
  table_no: z.string().trim().max(6).optional(),
  items: z
    .array(
      z.object({
        product_id: z.string().uuid(),
        qty: z.number().int().min(1).max(50),
        note: z.string().trim().max(200).optional(),
        option_item_ids: z.array(z.string().uuid()).optional(),
      }),
    )
    .min(1, "Pilih minimal satu menu."),
  payment: z.object({
    method: z.enum(["qris", "cash"]),
    cash_received: z.number().int().min(0).optional(),
  }),
});

export type WalkInOrderInput = z.infer<typeof walkInOrderSchema>;

export const createIngredientSchema = z.object({
  name: z.string().trim().min(1, "Isi nama bahan.").max(40),
  unit: z.enum(["g", "ml", "pcs", "kg", "buah"]),
  quantity: z.number().min(0, "Stok minimal 0."),
  low_threshold: z.number().min(0).optional(),
});

function assertPermission(session: PosSession | null, perm: string): PosSession {
  if (!session) {
    throw new ApiException("unauthorized", "Belum login.", 401);
  }
  if (!hasPermission(session, perm)) {
    throw new ApiException("forbidden", "Peran kamu tidak memiliki izin ini.", 403);
  }
  return session;
}

/**
 * Proyeksi StaffOrder sesuai kontrak OpenAPI:
 * Barista TIDAK PERNAH menerima field uang, customer_phone, payment, atau cancel.
 */
function projectOrderForRole(
  order: UnifiedOrder,
  canViewMoney: boolean,
): ApiSchemas["StaffOrder"] & { missing_ingredients?: string[] } {
  const missing =
    order.status === "paid" ? getMissingIngredientsForOrder(order) : [];

  const base: ApiSchemas["StaffOrder"] & { missing_ingredients?: string[] } = {
    id: order.id,
    order_no: order.order_no,
    status: order.status,
    source: order.source,
    order_type: order.order_type,
    table_no: order.table_no,
    customer_name: order.customer_name,
    note: order.note,
    prepared_by: order.prepared_by,
    created_at: order.created_at,
    paid_at: order.paid_at,
    updated_at: order.updated_at,
    items: order.items.map((item) =>
      canViewMoney
        ? item
        : {
            product_id: item.product_id,
            product_name: item.product_name,
            qty: item.qty,
            options: item.options.map((o) => ({
              group_name: o.group_name,
              option_label: o.option_label,
            })),
            note: item.note,
          },
    ),
    ...(missing.length > 0 ? { missing_ingredients: missing } : {}),
  };

  if (!canViewMoney) return base;

  return {
    ...base,
    customer_phone: order.customer_phone,
    subtotal: order.subtotal,
    discount: order.discount,
    total: order.total,
    payment: {
      method: order.payment_method,
      status: order.payment_status,
      cash_received: order.cash_received,
      change_due: order.change_due,
      confirmed_by: order.confirmed_by,
    },
    ...(order.cancel
      ? {
          cancel: {
            reason: order.cancel.reason as ApiSchemas["CancelReason"],
            note: order.cancel.note,
            by: order.cancel.by,
            at: order.cancel.at,
            refund_required: order.cancel.refund_required,
          },
        }
      : {}),
  };
}

async function syncOrderStatusToDb(order: UnifiedOrder): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    await db.query(
      `UPDATE orders
       SET status = $2, payment_status = $3, updated_at = NOW()
       WHERE order_no = $1`,
      [order.order_no, order.status, order.payment_status],
    );
  } catch {
    // ignore bila DB belum menyala
  }
}

export function listStaffOrders(session: PosSession | null) {
  if (!session) throw new ApiException("unauthorized", "Belum login.", 401);
  const canViewMoney = hasPermission(session, "pos.order.view_money");
  const { orders } = getSharedStore();

  const visible = canViewMoney
    ? orders
    : orders.filter(
        (o) => o.status !== "pending_payment" && o.status !== "cancelled",
      );

  return visible.map((o) => projectOrderForRole(o, canViewMoney));
}

export async function createWalkInOrder(
  session: PosSession | null,
  input: WalkInOrderInput,
) {
  const staff = assertPermission(session, "pos.order.walkin");
  const lines = await priceOrderItems(input.items);
  const total = lines.reduce((sum, l) => sum + l.line_total, 0);

  let cashReceived: number | undefined;
  let changeDue: number | undefined;
  if (input.payment.method === "cash") {
    cashReceived = input.payment.cash_received ?? 0;
    if (cashReceived < total) {
      throw new ApiException(
        "validation_failed",
        "Uang tunai kurang dari total pesanan.",
        400,
      );
    }
    changeDue = cashReceived - total;
  }

  const store = getSharedStore();
  store.seq += 1;
  const orderNo = formatOrderNo(store.seq);
  const nowIso = new Date().toISOString();

  const order: UnifiedOrder = {
    id: randomUUID(),
    order_no: orderNo,
    tracking_token: randomBytes(18).toString("base64url"),
    source: "pos",
    customer_name: input.customer_name?.trim() || "Pelanggan",
    customer_phone: "-",
    order_type: input.order_type,
    table_no: input.order_type === "dine_in" ? input.table_no?.trim() : undefined,
    note: "",
    status: "paid",
    payment_method: input.payment.method,
    payment_status: "paid",
    cash_received: cashReceived,
    change_due: changeDue,
    confirmed_by: staff.full_name,
    subtotal: total,
    discount: 0,
    total,
    items: lines,
    created_at: nowIso,
    paid_at: nowIso,
    updated_at: nowIso,
  };

  store.orders.unshift(order);
  return projectOrderForRole(order, true);
}

export async function confirmCashPayment(
  session: PosSession | null,
  orderNo: string,
  cashReceived: number,
) {
  const staff = assertPermission(session, "pos.pay.confirm");
  const order = getSharedStore().orders.find((o) => o.order_no === orderNo);
  if (!order) throw new ApiException("not_found", "Pesanan tidak ditemukan.", 404);
  if (order.status !== "pending_payment") {
    throw new ApiException(
      "invalid_status_transition",
      "Pesanan ini tidak menunggu pembayaran.",
      409,
    );
  }
  if (cashReceived < order.total) {
    throw new ApiException(
      "validation_failed",
      "Uang diterima kurang dari total pesanan.",
      400,
    );
  }

  const nowIso = new Date().toISOString();
  order.status = "paid";
  order.payment_status = "paid";
  order.cash_received = cashReceived;
  order.change_due = cashReceived - order.total;
  order.confirmed_by = staff.full_name;
  order.paid_at = nowIso;
  order.updated_at = nowIso;

  await syncOrderStatusToDb(order);
  return projectOrderForRole(order, true);
}

export async function cancelStaffOrder(
  session: PosSession | null,
  orderNo: string,
  reason: string,
  note?: string,
) {
  const staff = assertPermission(session, "pos.order.cancel");
  const order = getSharedStore().orders.find((o) => o.order_no === orderNo);
  if (!order) throw new ApiException("not_found", "Pesanan tidak ditemukan.", 404);
  if (order.status !== "pending_payment" && order.status !== "paid") {
    throw new ApiException(
      "invalid_status_transition",
      "Pesanan yang sedang diproses atau selesai tidak dapat dibatalkan.",
      409,
    );
  }

  const nowIso = new Date().toISOString();
  const wasPaid = order.status === "paid";
  order.status = "cancelled";
  order.cancel = {
    reason,
    note,
    by: staff.full_name,
    at: nowIso,
    refund_required: wasPaid,
  };
  order.updated_at = nowIso;

  await syncOrderStatusToDb(order);
  return projectOrderForRole(order, true);
}

export async function startStaffOrder(
  session: PosSession | null,
  orderNo: string,
) {
  const staff = assertPermission(session, "pos.order.start");
  const store = getSharedStore();
  const order = store.orders.find((o) => o.order_no === orderNo);
  if (!order) throw new ApiException("not_found", "Pesanan tidak ditemukan.", 404);
  if (order.status !== "paid") {
    throw new ApiException(
      "invalid_status_transition",
      "Hanya pesanan berstatus sudah dibayar yang dapat mulai diproses.",
      409,
    );
  }

  const missing = getMissingIngredientsForOrder(order);
  if (missing.length > 0) {
    throw new ApiException(
      "insufficient_stock",
      `Bahan tidak cukup: ${missing.join(", ")}`,
      409,
      missing.map((m) => ({ field: "ingredient", issue: m })),
    );
  }

  // Kurangi stok bahan secara atomik berdasarkan resep
  const nowIso = new Date().toISOString();
  for (const line of order.items) {
    const recipe = PRODUCT_RECIPES[line.product_id];
    if (!recipe) continue;
    for (const [key, perUnit] of Object.entries(recipe)) {
      const ing = store.ingredients.find((i) => i.key === key);
      if (!ing) continue;
      const used = Math.round(perUnit * line.qty * 100) / 100;
      ing.quantity = Math.max(0, Math.round((ing.quantity - used) * 100) / 100);
      ing.updated_at = nowIso;
    }
  }

  order.status = "preparing";
  order.prepared_by = staff.full_name;
  order.updated_at = nowIso;

  await syncOrderStatusToDb(order);
  return projectOrderForRole(
    order,
    hasPermission(staff, "pos.order.view_money"),
  );
}

export async function completeBaristaOrder(
  session: PosSession | null,
  orderNo: string,
) {
  const staff = assertPermission(session, "pos.order.ready");
  const order = getSharedStore().orders.find((o) => o.order_no === orderNo);
  if (!order) throw new ApiException("not_found", "Pesanan tidak ditemukan.", 404);
  if (order.status !== "preparing") {
    throw new ApiException(
      "invalid_status_transition",
      "Hanya pesanan yang sedang diproses yang dapat ditandai selesai.",
      409,
    );
  }

  const nowIso = new Date().toISOString();
  order.status = "completed";
  order.completed_at = nowIso;
  order.updated_at = nowIso;

  await syncOrderStatusToDb(order);
  return projectOrderForRole(
    order,
    hasPermission(staff, "pos.order.view_money"),
  );
}

export function getStockSnapshot(session: PosSession | null) {
  assertPermission(session, "stock.view");
  const { ingredients, stockLogs } = getSharedStore();

  const availability: ApiSchemas["MenuAvailability"][] = SEED_MENU.products.map(
    (p) => {
      const missing = getMissingIngredientsForProduct(p.id);
      return {
        product_id: p.id,
        name: p.name,
        available: missing.length === 0,
        missing_ingredients: missing,
      };
    },
  );

  return {
    ingredients: ingredients.map(toIngredientView),
    menu_availability: availability,
    movements: stockLogs.slice(0, 15),
  };
}

export function adjustIngredientStock(
  session: PosSession | null,
  ingredientId: string,
  quantity: number,
  note = "",
) {
  const staff = assertPermission(session, "stock.edit");
  const store = getSharedStore();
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
  return toIngredientView(ing);
}

export function markIngredientEmpty(
  session: PosSession | null,
  ingredientId: string,
) {
  const staff = assertPermission(session, "stock.edit");
  const store = getSharedStore();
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
  const store = getSharedStore();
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
