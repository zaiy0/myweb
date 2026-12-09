import { randomBytes, randomUUID } from "node:crypto";
import { orm } from "@/db";
import { orders } from "@/db/schema";
import { ApiException } from "@/lib/apiResponse";
import { hasPermission, type PosSession } from "@/lib/googleAuth";
import { verifySupervisorPin } from "@/services/posShiftService";
import {
  getMissingIngredientsForOrder,
  getSharedStore,
  type UnifiedOrder,
} from "@/services/posStore";
import { formatOrderNo, priceOrderItems } from "@/services/v1OrderService";
import type { ApiSchemas } from "@/types/api";
import { eq } from "drizzle-orm";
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

export function assertPosPermission(
  session: PosSession | null,
  permission: string,
): PosSession {
  if (!session) throw new ApiException("unauthorized", "Belum login.", 401);
  if (!hasPermission(session, permission)) {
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
): ApiSchemas["StaffOrder"] & {
  pickup_time?: string | null;
  missing_ingredients?: string[];
} {
  const missing =
    order.status === "paid" ? getMissingIngredientsForOrder(order) : [];

  const base: ApiSchemas["StaffOrder"] & {
    pickup_time?: string | null;
    missing_ingredients?: string[];
  } = {
    id: order.id,
    order_no: order.order_no,
    status: order.status,
    source: order.source,
    order_type: order.order_type,
    table_no: order.table_no,
    pickup_time: order.pickup_time,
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
    const dbPaymentStatus =
      order.payment_status === "refunded" ? "paid" : order.payment_status;
    await orm
      .update(orders)
      .set({
        status: order.status,
        paymentStatus: dbPaymentStatus,
        updatedAt: new Date(),
      })
      .where(eq(orders.orderNo, order.order_no));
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
  const staff = assertPosPermission(session, "pos.order.walkin");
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
    pickup_time: input.order_type === "pickup" ? "Secepatnya" : null,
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
  const staff = assertPosPermission(session, "pos.pay.confirm");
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
  supervisorPin?: string,
) {
  const staff = assertPosPermission(session, "pos.order.cancel");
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
  let actorLabel = staff.full_name;
  if (supervisorPin) {
    const auth = verifySupervisorPin(supervisorPin);
    actorLabel = `${staff.full_name} (PIN ${auth.authorized_by})`;
  }
  order.status = "cancelled";
  order.cancel = {
    reason,
    note,
    by: actorLabel,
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
  const staff = assertPosPermission(session, "pos.order.start");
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

  const nowIso = new Date().toISOString();
  for (const line of order.items) {
    const product = store.products.find((p) => p.id === line.product_id);
    if (!product) continue;
    for (const item of product.recipe) {
      const ing = store.ingredients.find((i) => i.id === item.ingredient_id);
      if (!ing) continue;
      const used = Math.round(item.qty * line.qty * 100) / 100;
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
  const staff = assertPosPermission(session, "pos.order.ready");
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
