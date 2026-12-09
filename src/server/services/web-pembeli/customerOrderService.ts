import { randomBytes, randomUUID } from "node:crypto";
import type { ApiOrderStatus, ApiSchemas } from "@/types/api";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { orm } from "../../db";
import { orderItems, orders } from "../../db/schema";
import { ApiException } from "../../lib/apiResponse";
import { safeCompare } from "../../lib/auth";
import {
  findDbOrderByIdempotencyKey,
  hashPayload,
  persistOrderInsert,
} from "../../repositories/dbPersistence";
import { getV1Menu, validateV1Promo } from "./customerMenuService";
import {
  getRuntimeStore,
  type UnifiedOrder,
  type UnifiedOrderLine,
} from "../shared/runtimeStore";

export const v1OrderCreateSchema = z
  .object({
    customer_name: z.string().trim().min(1, "Isi namamu dulu.").max(80),
    customer_phone: z
      .string()
      .trim()
      .regex(
        /^[0-9+]{8,16}$/,
        "Nomor WhatsApp harus 8–16 digit, hanya angka atau +.",
      ),
    order_type: z.enum(["pickup", "dine_in"]),
    table_no: z.string().trim().max(6).optional(),
    pickup_time: z.string().nullable().optional(),
    note: z.string().trim().max(300).optional(),
    payment_method: z.enum(["qris", "cash"]),
    promo_code: z.string().trim().max(40).optional(),
    items: z
      .array(
        z.object({
          product_id: z.string().uuid(),
          qty: z.number().int().min(1).max(50),
          note: z.string().trim().max(200).optional(),
          option_item_ids: z.array(z.string().uuid()).optional(),
        }),
      )
      .min(1, "Keranjang masih kosong.")
      .max(30),
  })
  .superRefine((data, ctx) => {
    if (data.order_type === "dine_in" && !data.table_no) {
      ctx.addIssue({
        code: "custom",
        path: ["table_no"],
        message: "Isi nomor mejamu.",
      });
    }
  });

export type V1OrderCreateInput = z.infer<typeof v1OrderCreateSchema>;

export function statusToStep(status: ApiOrderStatus): number {
  switch (status) {
    case "pending_payment":
      return 0;
    case "paid":
      return 1;
    case "preparing":
      return 2;
    case "completed":
      return 3;
    case "cancelled":
    default:
      return 0;
  }
}

export function formatOrderNo(seq: number): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const yy = pad(now.getFullYear() % 100);
  const mm = pad(now.getMonth() + 1);
  const dd = pad(now.getDate());
  return `KP-${yy}${mm}${dd}-${String(seq).padStart(4, "0")}`;
}

export async function priceOrderItems(
  items: V1OrderCreateInput["items"],
): Promise<UnifiedOrderLine[]> {
  const menu = await getV1Menu();
  const productMap = new Map(menu.products.map((p) => [p.id, p]));
  const groupMap = new Map(menu.option_groups.map((g) => [g.id, g]));
  const optionItemMap = new Map<
    string,
    { group: ApiSchemas["OptionGroup"]; item: ApiSchemas["OptionItem"] }
  >();

  for (const group of menu.option_groups) {
    for (const item of group.items ?? []) {
      if (item.id) optionItemMap.set(item.id, { group, item });
    }
  }

  return items.map((itemInput) => {
    const product = productMap.get(itemInput.product_id);
    if (!product) {
      throw new ApiException("not_found", "Menu tidak ditemukan.", 404);
    }
    if (!product.available) {
      throw new ApiException(
        "product_unavailable",
        `${product.name} sedang habis.`,
        409,
      );
    }

    const allowedGroupIds = new Set(product.option_group_ids ?? []);
    const selectedOptions: UnifiedOrderLine["options"] = [];
    const chosenGroups = new Set<string>();
    let extraPrice = 0;

    for (const optionId of [...new Set(itemInput.option_item_ids ?? [])]) {
      const found = optionItemMap.get(optionId);
      if (!found || !found.group.id || !allowedGroupIds.has(found.group.id)) {
        throw new ApiException("invalid_option", "Pilihan opsi tidak valid.", 400);
      }
      if (found.group.type === "single" && chosenGroups.has(found.group.id)) {
        throw new ApiException(
          "invalid_option",
          `Hanya boleh memilih satu opsi untuk ${found.group.name}.`,
          400,
        );
      }
      chosenGroups.add(found.group.id);
      const delta = found.item.price_delta ?? 0;
      extraPrice += delta;
      selectedOptions.push({
        group_name: found.group.name,
        option_label: found.item.label,
        price_delta: delta,
      });
    }

    for (const gid of allowedGroupIds) {
      const grp = groupMap.get(gid);
      if (grp?.is_required && !chosenGroups.has(gid)) {
        throw new ApiException(
          "required_option_missing",
          `Opsi ${grp.name} wajib dipilih.`,
          400,
        );
      }
    }

    const unitPrice = product.base_price + extraPrice;
    return {
      product_id: product.id,
      product_name: product.name,
      qty: itemInput.qty,
      options: selectedOptions,
      note: itemInput.note ?? "",
      unit_price: unitPrice,
      line_total: unitPrice * itemInput.qty,
    };
  });
}

function buildOrderCreated(
  order: UnifiedOrder,
): ApiSchemas["OrderCreated"] {
  const isCash = order.payment_method === "cash";
  return {
    order_no: order.order_no,
    status: order.status,
    subtotal: order.subtotal,
    discount: order.discount,
    total: order.total,
    items: order.items,
    payment: isCash
      ? {
          method: "cash",
          status:
            order.payment_status === "refunded" ? "paid" : order.payment_status,
          instruction: "Bayar di kasir sebelum pesanan dibuat.",
        }
      : {
          method: "qris",
          status:
            order.payment_status === "refunded" ? "paid" : order.payment_status,
          instruction: "QRIS prototipe dianggap lunas.",
        },
    tracking_token: order.tracking_token,
    created_at: order.created_at,
  };
}

export async function createV1Order(
  input: V1OrderCreateInput,
  idempotencyKey?: string | null,
): Promise<ApiSchemas["OrderCreated"]> {
  const store = getRuntimeStore();
  const rawKey = idempotencyKey?.trim().slice(0, 72) || null;
  const scopedKey = rawKey ? `web:${rawKey}` : null;
  const payloadHash = hashPayload(input);

  if (scopedKey) {
    const cached = store.idempotency.get(scopedKey);
    if (cached) {
      if (cached.hash !== payloadHash) {
        throw new ApiException(
          "idempotency_conflict",
          "Idempotency-Key sudah dipakai untuk permintaan pesanan yang berbeda.",
          409,
        );
      }
      return cached.response as ApiSchemas["OrderCreated"];
    }

    const existingDb = await findDbOrderByIdempotencyKey(scopedKey);
    if (existingDb) {
      if (
        existingDb.row.idempotencyHash &&
        existingDb.row.idempotencyHash !== payloadHash
      ) {
        throw new ApiException(
          "idempotency_conflict",
          "Idempotency-Key sudah dipakai untuk permintaan pesanan yang berbeda.",
          409,
        );
      }
      const reconstructed: UnifiedOrder = {
        id: existingDb.row.id,
        order_no: existingDb.row.orderNo,
        tracking_token: existingDb.row.trackingToken,
        source: existingDb.row.source,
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
      const result = buildOrderCreated(reconstructed);
      store.idempotency.set(scopedKey, { hash: payloadHash, response: result });
      return result;
    }
  }

  const lines = await priceOrderItems(input.items);
  const subtotal = lines.reduce((sum, line) => sum + line.line_total, 0);
  let discount = 0;
  let promoCode: string | null = null;

  if (input.promo_code?.trim()) {
    const promo = await validateV1Promo(input.promo_code, subtotal);
    if (!promo.valid) {
      throw new ApiException(
        "promo_invalid",
        promo.reason ?? "Kode promo tidak valid.",
        400,
      );
    }
    discount = promo.discount ?? 0;
    promoCode = input.promo_code.trim().toUpperCase();
  }

  const total = subtotal - discount;
  const isCash = input.payment_method === "cash";
  const status: ApiOrderStatus = isCash ? "pending_payment" : "paid";
  const paymentStatus: ApiSchemas["PaymentInfo"]["status"] = isCash
    ? "pending"
    : "paid";
  const trackingToken = randomBytes(18).toString("base64url");
  const nowIso = new Date().toISOString();

  store.seq += 1;
  const orderNo = formatOrderNo(store.seq);
  const orderId = randomUUID();

  const unified: UnifiedOrder = {
    id: orderId,
    order_no: orderNo,
    tracking_token: trackingToken,
    source: "web",
    idempotency_key: scopedKey,
    idempotency_hash: scopedKey ? payloadHash : null,
    customer_name: input.customer_name,
    customer_phone: input.customer_phone,
    order_type: input.order_type,
    table_no: input.order_type === "dine_in" ? input.table_no : undefined,
    pickup_time: input.pickup_time ?? null,
    note: input.note ?? "",
    status,
    payment_method: input.payment_method,
    payment_status: paymentStatus,
    subtotal,
    discount,
    total,
    items: lines,
    created_at: nowIso,
    paid_at: isCash ? null : nowIso,
    updated_at: nowIso,
  };

  const { duplicate } = await persistOrderInsert(unified, promoCode);
  if (duplicate && scopedKey) {
    const existingDb = await findDbOrderByIdempotencyKey(scopedKey);
    if (existingDb) {
      if (
        existingDb.row.idempotencyHash &&
        existingDb.row.idempotencyHash !== payloadHash
      ) {
        throw new ApiException(
          "idempotency_conflict",
          "Idempotency-Key sudah dipakai untuk permintaan pesanan yang berbeda.",
          409,
        );
      }
      const existingResult = buildOrderCreated({
        ...unified,
        id: existingDb.row.id,
        order_no: existingDb.row.orderNo,
        tracking_token: existingDb.row.trackingToken,
      });
      store.idempotency.set(scopedKey, {
        hash: payloadHash,
        response: existingResult,
      });
      return existingResult;
    }
  }

  store.orders.unshift(unified);
  const result = buildOrderCreated(unified);
  if (scopedKey) {
    store.idempotency.set(scopedKey, { hash: payloadHash, response: result });
  }
  return result;
}

export async function getV1OrderStatus(
  orderNo: string,
  auth: { token?: string | null; phone?: string | null },
): Promise<ApiSchemas["OrderPublicStatus"]> {
  if (!auth.token && !auth.phone) {
    throw new ApiException(
      "unauthorized",
      "Wajib menyertakan X-Tracking-Token atau query phone.",
      401,
    );
  }

  const mem = getRuntimeStore().orders.find((o) => o.order_no === orderNo);
  if (mem) {
    const validToken = Boolean(
      auth.token && safeCompare(auth.token, mem.tracking_token),
    );
    const validPhone = Boolean(auth.phone && auth.phone === mem.customer_phone);
    if (!validToken && !validPhone) {
      throw new ApiException("not_found", "Pesanan tidak ditemukan.", 404);
    }
    return {
      order_no: mem.order_no,
      status: mem.status,
      step: statusToStep(mem.status),
      total: mem.total,
      items: mem.items,
      updated_at: mem.updated_at,
    };
  }

  if (process.env.DATABASE_URL) {
    try {
      const [row] = await orm
        .select()
        .from(orders)
        .where(eq(orders.orderNo, orderNo))
        .limit(1);

      if (row) {
        const validToken = Boolean(
          auth.token && safeCompare(auth.token, row.trackingToken),
        );
        const validPhone = Boolean(auth.phone && auth.phone === row.customerPhone);
        if (!validToken && !validPhone) {
          throw new ApiException("not_found", "Pesanan tidak ditemukan.", 404);
        }
        const items = await orm
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, row.id));

        return {
          order_no: row.orderNo,
          status: row.status,
          step: statusToStep(row.status),
          total: row.total,
          items: items.map((i) => ({
            product_id: i.productId,
            product_name: i.productName,
            qty: i.qty,
            options: i.optionsJson,
            note: i.note,
            unit_price: i.unitPrice,
            line_total: i.lineTotal,
          })),
          updated_at: row.updatedAt.toISOString(),
        };
      }
    } catch (err) {
      if (err instanceof ApiException) throw err;
    }
  }

  throw new ApiException("not_found", "Pesanan tidak ditemukan.", 404);
}
