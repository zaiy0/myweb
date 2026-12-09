import { randomBytes, randomUUID } from "node:crypto";
import type { ApiSchemas } from "@/types/api";
import { z } from "zod";
import { ApiException } from "../../lib/apiResponse";
import { hasPermission, type PosSession } from "../../lib/auth";
import {
  findDbOrderByIdempotencyKey,
  hashPayload,
  persistIngredientUpdate,
  persistOrderInsert,
  persistOrderUpdate,
} from "../../repositories/dbPersistence";
import { formatOrderNo, priceOrderItems } from "../web-pembeli/customerOrderService";
import {
  requireActiveShiftForCashier,
  verifySupervisorPin,
} from "./posShiftService";
import {
  getMissingIngredientsForOrder,
  getRuntimeStore,
  type UnifiedOrder,
} from "../shared/runtimeStore";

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
    throw new ApiException(
      "forbidden",
      "Peran kamu tidak memiliki izin ini.",
      403,
    );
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

export function listStaffOrders(session: PosSession | null) {
  if (!session) throw new ApiException("unauthorized", "Belum login.", 401);
  const canViewMoney = hasPermission(session, "pos.order.view_money");
  const { orders } = getRuntimeStore();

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
  idempotencyKey?: string | null,
) {
  const staff = assertPosPermission(session, "pos.order.walkin");
  const activeShift = requireActiveShiftForCashier(staff);

  const store = getRuntimeStore();
  const rawKey = idempotencyKey?.trim().slice(0, 72) || null;
  const scopedKey = rawKey ? `pos:${rawKey}` : null;
  const payloadHash = hashPayload({ ...input, cashier: staff.employee_id });

  if (scopedKey) {
    const cached = store.idempotency.get(scopedKey);
    if (cached) {
      if (cached.hash !== payloadHash) {
        throw new ApiException(
          "idempotency_conflict",
          "Idempotency-Key sudah dipakai untuk pesanan walk-in yang berbeda.",
          409,
        );
      }
      return cached.response as ReturnType<typeof projectOrderForRole>;
    }

    const existingDb = await findDbOrderByIdempotencyKey(scopedKey);
    if (existingDb) {
      if (
        existingDb.row.idempotencyHash &&
        existingDb.row.idempotencyHash !== payloadHash
      ) {
        throw new ApiException(
          "idempotency_conflict",
          "Idempotency-Key sudah dipakai untuk pesanan walk-in yang berbeda.",
          409,
        );
      }
      const reconstructed: UnifiedOrder = {
        id: existingDb.row.id,
        order_no: existingDb.row.orderNo,
        tracking_token: existingDb.row.trackingToken,
        source: existingDb.row.source,
        shift_id: existingDb.row.shiftId,
        idempotency_key: scopedKey,
        idempotency_hash: existingDb.row.idempotencyHash,
        customer_name: existingDb.row.customerName,
        customer_phone: existingDb.row.customerPhone,
        order_type: existingDb.row.orderType,
        table_no: existingDb.row.tableNo ?? undefined,
        pickup_time: existingDb.row.pickupTime,
        note: existingDb.row.note,
        status: existingDb.row.status,
        payment_method: existingDb.row.paymentMethod,
        payment_status: existingDb.row.paymentStatus,
        cash_received: existingDb.row.cashReceived ?? undefined,
        change_due: existingDb.row.changeDue ?? undefined,
        confirmed_by: existingDb.row.confirmedBy ?? undefined,
        subtotal: existingDb.row.subtotal,
        discount: existingDb.row.discount,
        total: existingDb.row.total,
        items: existingDb.items.map((i) => ({
          product_id: i.productId,
          product_name: i.productName,
          qty: i.qty,
          options: i.optionsJson,
          note: i.note,
          unit_price: i.unitPrice,
          line_total: i.lineTotal,
        })),
        created_at: existingDb.row.createdAt.toISOString(),
        paid_at: existingDb.row.paidAt ? existingDb.row.paidAt.toISOString() : null,
        updated_at: existingDb.row.updatedAt.toISOString(),
      };
      const projected = projectOrderForRole(reconstructed, true);
      store.idempotency.set(scopedKey, {
        hash: payloadHash,
        response: projected,
      });
      return projected;
    }
  }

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

  store.seq += 1;
  const orderNo = formatOrderNo(store.seq);
  const nowIso = new Date().toISOString();

  const order: UnifiedOrder = {
    id: randomUUID(),
    order_no: orderNo,
    tracking_token: randomBytes(18).toString("base64url"),
    source: "pos",
    shift_id: activeShift.id,
    idempotency_key: scopedKey,
    idempotency_hash: scopedKey ? payloadHash : null,
    customer_name: input.customer_name?.trim() || "Pelanggan",
    customer_phone: "-",
    order_type: input.order_type,
    table_no:
      input.order_type === "dine_in" ? input.table_no?.trim() : undefined,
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

  const { duplicate } = await persistOrderInsert(order);
  if (duplicate && scopedKey) {
    const existingDb = await findDbOrderByIdempotencyKey(scopedKey);
    if (existingDb) {
      if (
        existingDb.row.idempotencyHash &&
        existingDb.row.idempotencyHash !== payloadHash
      ) {
        throw new ApiException(
          "idempotency_conflict",
          "Idempotency-Key sudah dipakai untuk pesanan walk-in yang berbeda.",
          409,
        );
      }
      const existingProjected = projectOrderForRole(
        {
          ...order,
          id: existingDb.row.id,
          order_no: existingDb.row.orderNo,
        },
        true,
      );
      store.idempotency.set(scopedKey, {
        hash: payloadHash,
        response: existingProjected,
      });
      return existingProjected;
    }
  }

  store.orders.unshift(order);
  const projected = projectOrderForRole(order, true);
  if (scopedKey) {
    store.idempotency.set(scopedKey, { hash: payloadHash, response: projected });
  }
  return projected;
}

export async function confirmCashPayment(
  session: PosSession | null,
  orderNo: string,
  cashReceived: number,
) {
  const staff = assertPosPermission(session, "pos.pay.confirm");
  const activeShift = requireActiveShiftForCashier(staff);
  const order = getRuntimeStore().orders.find((o) => o.order_no === orderNo);
  if (!order) {
    throw new ApiException("not_found", "Pesanan tidak ditemukan.", 404);
  }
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
  order.shift_id = activeShift.id;
  order.cash_received = cashReceived;
  order.change_due = cashReceived - order.total;
  order.confirmed_by = staff.full_name;
  order.paid_at = nowIso;
  order.updated_at = nowIso;

  await persistOrderUpdate(order);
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
  const order = getRuntimeStore().orders.find((o) => o.order_no === orderNo);
  if (!order) {
    throw new ApiException("not_found", "Pesanan tidak ditemukan.", 404);
  }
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

  await persistOrderUpdate(order);
  return projectOrderForRole(order, true);
}

export async function startStaffOrder(
  session: PosSession | null,
  orderNo: string,
) {
  const staff = assertPosPermission(session, "pos.order.start");
  const store = getRuntimeStore();
  const order = store.orders.find((o) => o.order_no === orderNo);
  if (!order) {
    throw new ApiException("not_found", "Pesanan tidak ditemukan.", 404);
  }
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
      await persistIngredientUpdate(ing.id, ing.quantity);
    }
  }

  order.status = "preparing";
  order.prepared_by = staff.full_name;
  order.updated_at = nowIso;

  await persistOrderUpdate(order);
  return projectOrderForRole(
    order,
    hasPermission(staff, "pos.order.view_money"),
  );
}

export async function completeBaristaOrder(
  session: PosSession | null,
  orderNo: string,
) {
  const staff = assertPosPermission(session, "pos.order.complete");
  const order = getRuntimeStore().orders.find((o) => o.order_no === orderNo);
  if (!order) {
    throw new ApiException("not_found", "Pesanan tidak ditemukan.", 404);
  }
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

  await persistOrderUpdate(order);
  return projectOrderForRole(
    order,
    hasPermission(staff, "pos.order.view_money"),
  );
}
