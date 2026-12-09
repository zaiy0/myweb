import { createHash } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { orm } from "../db";
import {
  ingredients,
  orderItems,
  orders,
  shifts,
  staffUsers,
  wasteLogs,
} from "../db/schema";
import {
  getRuntimeStore,
  type AdminShiftRecord,
  type AdminUserRecord,
  type AdminWasteRecord,
  type UnifiedOrder,
} from "../services/shared/runtimeStore";

export function hashPayload(payload: unknown): string {
  return createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

function isDbEnabled(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

/** Muat data permanen dari PostgreSQL ke runtime cache saat server baru menyala. */
export async function hydrateFromDatabase(): Promise<void> {
  const store = getRuntimeStore();
  if (store.hydrated || !isDbEnabled()) return;
  store.hydrated = true;

  try {
    const [dbUsers, dbShifts, dbWaste, dbIngredients, dbOrders] =
      await Promise.all([
        orm.select().from(staffUsers),
        orm.select().from(shifts).orderBy(desc(shifts.openedAt)).limit(100),
        orm
          .select()
          .from(wasteLogs)
          .orderBy(desc(wasteLogs.createdAt))
          .limit(100),
        orm.select().from(ingredients),
        orm.select().from(orders).orderBy(desc(orders.createdAt)).limit(200),
      ]);

    if (dbUsers.length > 0) {
      store.users = dbUsers.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        is_active: u.isActive,
        password_hash: u.passwordHash,
        pin_hash: u.pinHash,
        created_at: u.createdAt.toISOString(),
      }));
    }

    if (dbShifts.length > 0) {
      store.shifts = dbShifts.map((s) => ({
        id: s.id,
        cashier_id: s.cashierId,
        cashier: s.cashierName,
        opened_at: s.openedAt.getTime(),
        closed_at: s.closedAt ? s.closedAt.getTime() : null,
        opening_cash: s.openingCash,
        expected_cash: s.expectedCash,
        physical_cash: s.physicalCash,
        cash_diff: s.cashDiff,
        note: s.note,
      }));
    }

    if (dbWaste.length > 0) {
      store.waste = dbWaste.map((w) => ({
        id: w.id,
        ts: w.createdAt.getTime(),
        reported_by: w.reportedBy,
        ingredient_id: w.ingredientId,
        qty: w.qty,
        reason: w.reason,
        status: w.status,
      }));
    }

    if (dbIngredients.length > 0) {
      for (const dbIng of dbIngredients) {
        const existing = store.ingredients.find(
          (i) => i.id === dbIng.id || i.key === dbIng.key,
        );
        if (existing) {
          existing.quantity = dbIng.currentStock;
          existing.cost_per_unit = dbIng.costPerUnit;
          existing.low_threshold = dbIng.minStock;
          existing.updated_at = dbIng.updatedAt.toISOString();
        }
      }
    }

    if (dbOrders.length > 0) {
      const hydratedOrders: UnifiedOrder[] = [];
      for (const row of dbOrders) {
        const items = await orm
          .select()
          .from(orderItems)
          .where(eq(orderItems.orderId, row.id));
        hydratedOrders.push({
          id: row.id,
          order_no: row.orderNo,
          tracking_token: row.trackingToken,
          source: row.source,
          shift_id: row.shiftId,
          idempotency_key: row.idempotencyKey,
          idempotency_hash: row.idempotencyHash,
          customer_name: row.customerName,
          customer_phone: row.customerPhone,
          order_type: row.orderType,
          table_no: row.tableNo ?? undefined,
          pickup_time: row.pickupTime,
          note: row.note,
          status: row.status,
          payment_method: row.paymentMethod,
          payment_status: row.paymentStatus,
          cash_received: row.cashReceived ?? undefined,
          change_due: row.changeDue ?? undefined,
          confirmed_by: row.confirmedBy ?? undefined,
          prepared_by: row.preparedBy ?? undefined,
          cancel: row.cancelJson ?? undefined,
          subtotal: row.subtotal,
          discount: row.discount,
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
          created_at: row.createdAt.toISOString(),
          paid_at: row.paidAt ? row.paidAt.toISOString() : null,
          updated_at: row.updatedAt.toISOString(),
        });
      }
      store.orders = hydratedOrders;
    }
  } catch {
    // Tetap jalan jika database lokal belum menyala
  }
}

export async function findDbOrderByIdempotencyKey(scopedKey: string) {
  if (!isDbEnabled()) return null;
  try {
    const [row] = await orm
      .select()
      .from(orders)
      .where(eq(orders.idempotencyKey, scopedKey))
      .limit(1);
    if (!row) return null;
    const items = await orm
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, row.id));
    return { row, items };
  } catch {
    return null;
  }
}

export async function persistOrderInsert(
  order: UnifiedOrder,
  promoCode: string | null = null,
): Promise<{ duplicate: boolean }> {
  if (!isDbEnabled()) return { duplicate: false };
  try {
    await orm.transaction(async (tx) => {
      await tx.insert(orders).values({
        id: order.id,
        orderNo: order.order_no,
        trackingToken: order.tracking_token,
        source: order.source,
        shiftId: order.shift_id ?? null,
        idempotencyKey: order.idempotency_key ?? null,
        idempotencyHash: order.idempotency_hash ?? null,
        customerName: order.customer_name,
        customerPhone: order.customer_phone,
        orderType: order.order_type,
        tableNo: order.table_no ?? null,
        pickupTime: order.pickup_time ?? null,
        note: order.note,
        paymentMethod: order.payment_method,
        paymentStatus: order.payment_status,
        status: order.status,
        cashReceived: order.cash_received ?? null,
        changeDue: order.change_due ?? null,
        confirmedBy: order.confirmed_by ?? null,
        preparedBy: order.prepared_by ?? null,
        paidAt: order.paid_at ? new Date(order.paid_at) : null,
        cancelJson: order.cancel ?? null,
        promoCode,
        subtotal: order.subtotal,
        discount: order.discount,
        total: order.total,
      });

      if (order.items.length > 0) {
        await tx.insert(orderItems).values(
          order.items.map((line) => ({
            orderId: order.id,
            productId: line.product_id,
            productName: line.product_name,
            qty: line.qty,
            unitPrice: line.unit_price,
            lineTotal: line.line_total,
            optionsJson: line.options,
            note: line.note,
          })),
        );
      }
    });
    return { duplicate: false };
  } catch (err: unknown) {
    const pgCode =
      (err as { code?: string; cause?: { code?: string } })?.code ??
      (err as { cause?: { code?: string } })?.cause?.code;
    if (pgCode === "23505") {
      return { duplicate: true };
    }
    return { duplicate: false };
  }
}

export async function persistOrderUpdate(order: UnifiedOrder): Promise<void> {
  if (!isDbEnabled()) return;
  try {
    await orm
      .update(orders)
      .set({
        status: order.status,
        paymentStatus: order.payment_status,
        shiftId: order.shift_id ?? null,
        cashReceived: order.cash_received ?? null,
        changeDue: order.change_due ?? null,
        confirmedBy: order.confirmed_by ?? null,
        preparedBy: order.prepared_by ?? null,
        paidAt: order.paid_at ? new Date(order.paid_at) : null,
        cancelJson: order.cancel ?? null,
        updatedAt: new Date(order.updated_at),
      })
      .where(eq(orders.orderNo, order.order_no));
  } catch {
    // ignore bila DB belum menyala
  }
}

export async function persistShiftInsert(shift: AdminShiftRecord): Promise<void> {
  if (!isDbEnabled()) return;
  try {
    await orm.insert(shifts).values({
      id: shift.id,
      cashierId: shift.cashier_id,
      cashierName: shift.cashier,
      openedAt: new Date(shift.opened_at),
      closedAt: shift.closed_at ? new Date(shift.closed_at) : null,
      openingCash: shift.opening_cash,
      expectedCash: shift.expected_cash,
      physicalCash: shift.physical_cash,
      cashDiff: shift.cash_diff,
      note: shift.note,
    });
  } catch {
    // ignore bila DB belum menyala
  }
}

export async function persistShiftClose(shift: AdminShiftRecord): Promise<void> {
  if (!isDbEnabled()) return;
  try {
    await orm
      .update(shifts)
      .set({
        closedAt: shift.closed_at ? new Date(shift.closed_at) : null,
        expectedCash: shift.expected_cash,
        physicalCash: shift.physical_cash,
        cashDiff: shift.cash_diff,
        note: shift.note,
      })
      .where(eq(shifts.id, shift.id));
  } catch {
    // ignore bila DB belum menyala
  }
}

export async function persistWasteInsert(waste: AdminWasteRecord): Promise<void> {
  if (!isDbEnabled()) return;
  try {
    await orm.insert(wasteLogs).values({
      id: waste.id,
      ingredientId: waste.ingredient_id,
      qty: waste.qty,
      reason: waste.reason,
      reportedBy: waste.reported_by,
      status: waste.status,
      createdAt: new Date(waste.ts),
    });
  } catch {
    // ignore bila DB belum menyala
  }
}

export async function persistWasteStatus(
  wasteId: string,
  status: "approved" | "rejected",
): Promise<void> {
  if (!isDbEnabled()) return;
  try {
    await orm
      .update(wasteLogs)
      .set({ status })
      .where(eq(wasteLogs.id, wasteId));
  } catch {
    // ignore bila DB belum menyala
  }
}

export async function persistStaffUserInsert(user: AdminUserRecord): Promise<void> {
  if (!isDbEnabled()) return;
  try {
    await orm.insert(staffUsers).values({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.is_active,
      passwordHash: user.password_hash,
      pinHash: user.pin_hash,
      createdAt: new Date(user.created_at),
    });
  } catch {
    // ignore bila DB belum menyala
  }
}

export async function persistStaffUserUpdate(user: AdminUserRecord): Promise<void> {
  if (!isDbEnabled()) return;
  try {
    await orm
      .update(staffUsers)
      .set({
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.is_active,
        passwordHash: user.password_hash,
        pinHash: user.pin_hash,
      })
      .where(eq(staffUsers.id, user.id));
  } catch {
    // ignore bila DB belum menyala
  }
}

export async function persistIngredientUpdate(
  ingredientId: string,
  currentStock: number,
  costPerUnit?: number,
): Promise<void> {
  if (!isDbEnabled()) return;
  try {
    await orm
      .update(ingredients)
      .set({
        currentStock,
        ...(costPerUnit !== undefined ? { costPerUnit } : {}),
        updatedAt: new Date(),
      })
      .where(eq(ingredients.id, ingredientId));
  } catch {
    // ignore bila DB belum menyala
  }
}
