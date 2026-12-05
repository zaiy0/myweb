import { randomBytes, randomUUID } from "node:crypto";
import { ApiException } from "@/lib/apiResponse";
import { db } from "@/lib/db";
import { safeCompare } from "@/lib/googleAuth";
import {
  getSharedStore,
  type UnifiedOrder,
  type UnifiedOrderLine,
} from "@/services/posStore";
import { getV1Menu, validateV1Promo } from "@/services/v1MenuService";
import type { ApiOrderStatus, ApiSchemas } from "@/types/api";
import { z } from "zod";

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
    case "ready":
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

export async function createV1Order(
  input: V1OrderCreateInput,
  idempotencyKey?: string | null,
): Promise<ApiSchemas["OrderCreated"]> {
  const store = getSharedStore();
  const normalizedKey = idempotencyKey?.trim().slice(0, 80) || null;
  if (normalizedKey) {
    const cached = store.idempotency.get(normalizedKey);
    if (cached) return cached;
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

  const payment: ApiSchemas["PaymentInfo"] = isCash
    ? {
        method: "cash",
        status: paymentStatus,
        instruction: "Bayar di kasir sebelum pesanan dibuat.",
      }
    : {
        method: "qris",
        status: paymentStatus,
        instruction: "QRIS prototipe dianggap lunas.",
      };

  store.seq += 1;
  let orderNo = formatOrderNo(store.seq);
  let orderId: string = randomUUID();

  // Persist ke PostgreSQL bila tersedia
  if (process.env.DATABASE_URL) {
    try {
      const client = await db.connect();
      try {
        await client.query("BEGIN");
        const countRes = await client.query<{ cnt: string }>(
          "SELECT COUNT(*)::text AS cnt FROM orders WHERE created_at::date = CURRENT_DATE",
        );
        orderNo = formatOrderNo(Number(countRes.rows[0]?.cnt ?? 0) + 1);
        const inserted = await client.query<{ id: string }>(
          `INSERT INTO orders
            (order_no, tracking_token, idempotency_key, customer_name, customer_phone,
             order_type, table_no, pickup_time, note, payment_method, payment_status,
             status, promo_code, subtotal, discount, total)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
           RETURNING id`,
          [
            orderNo,
            trackingToken,
            idempotencyKey || null,
            input.customer_name,
            input.customer_phone,
            input.order_type,
            input.order_type === "dine_in" ? input.table_no ?? null : null,
            input.pickup_time ?? null,
            input.note ?? "",
            input.payment_method,
            paymentStatus,
            status,
            promoCode,
            subtotal,
            discount,
            total,
          ],
        );
        orderId = inserted.rows[0].id;
        for (const line of lines) {
          await client.query(
            `INSERT INTO order_items
              (order_id, product_id, product_name, qty, unit_price, line_total, options_json, note)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
            [
              orderId,
              line.product_id,
              line.product_name,
              line.qty,
              line.unit_price,
              line.line_total,
              JSON.stringify(line.options),
              line.note,
            ],
          );
        }
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      } finally {
        client.release();
      }
    } catch (err) {
      if (err instanceof ApiException) throw err;
    }
  }

  // Simpan juga ke shared store agar langsung muncul di papan POS (/pos)
  const unified: UnifiedOrder = {
    id: orderId,
    order_no: orderNo,
    tracking_token: trackingToken,
    source: "web",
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
  store.orders.unshift(unified);

  const result: ApiSchemas["OrderCreated"] = {
    order_no: orderNo,
    status,
    subtotal,
    discount,
    total,
    items: lines,
    payment,
    tracking_token: trackingToken,
    created_at: nowIso,
  };

  if (normalizedKey) {
    store.idempotency.set(normalizedKey, result);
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

  // Cek shared store terlebih dahulu (selalu sinkron dengan aksi POS)
  const mem = getSharedStore().orders.find((o) => o.order_no === orderNo);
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
      const { rows } = await db.query<{
        order_no: string;
        tracking_token: string;
        customer_phone: string;
        status: ApiOrderStatus;
        total: number;
        updated_at: Date;
        items: ApiSchemas["OrderLine"][];
      }>(
        `SELECT o.order_no, o.tracking_token, o.customer_phone, o.status, o.total, o.updated_at,
          COALESCE((
            SELECT json_agg(json_build_object(
              'product_id', i.product_id, 'product_name', i.product_name, 'qty', i.qty,
              'options', i.options_json, 'note', i.note,
              'unit_price', i.unit_price, 'line_total', i.line_total
            ) ORDER BY i.id)
            FROM order_items i WHERE i.order_id = o.id
          ), '[]'::json) AS items
         FROM orders o WHERE o.order_no = $1`,
        [orderNo],
      );
      const row = rows[0];
      if (row) {
        const validToken = auth.token && auth.token === row.tracking_token;
        const validPhone = auth.phone && auth.phone === row.customer_phone;
        if (!validToken && !validPhone) {
          throw new ApiException("not_found", "Pesanan tidak ditemukan.", 404);
        }
        return {
          order_no: row.order_no,
          status: row.status,
          step: statusToStep(row.status),
          total: row.total,
          items: row.items,
          updated_at: row.updated_at.toISOString(),
        };
      }
    } catch (err) {
      if (err instanceof ApiException) throw err;
    }
  }

  throw new ApiException("not_found", "Pesanan tidak ditemukan.", 404);
}
