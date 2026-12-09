import { randomUUID } from "node:crypto";
import { z } from "zod";
import { ApiException } from "../../lib/apiResponse";
import { verifySecret, type PosSession } from "../../lib/auth";
import {
  persistShiftClose,
  persistShiftInsert,
  persistWasteInsert,
} from "../../repositories/dbPersistence";
import {
  getRuntimeStore,
  type AdminShiftRecord,
  type AdminWasteRecord,
} from "../shared/runtimeStore";

export const openShiftSchema = z.object({
  opening_cash: z.number().int().min(0, "Modal awal minimal 0."),
});

export const closeShiftSchema = z.object({
  physical_cash: z.number().int().min(0, "Uang fisik minimal 0."),
  note: z.string().trim().max(200).optional().default(""),
});

export const reportWasteSchema = z.object({
  ingredient_id: z.string().min(1, "Pilih bahan baku."),
  qty: z.number().positive("Jumlah harus lebih dari 0."),
  reason: z.string().trim().min(1, "Alasan wajib diisi.").max(160),
});

export interface PosActiveShiftView {
  id: string;
  cashier: string;
  opened_at: number;
  opening_cash: number;
}

function assertStaff(session: PosSession | null): PosSession {
  if (!session) throw new ApiException("unauthorized", "Belum login.", 401);
  return session;
}

export function getActivePosShift(
  session: PosSession | null,
): PosActiveShiftView | null {
  const staff = assertStaff(session);
  const store = getRuntimeStore();
  const active = store.shifts.find(
    (s) => s.closed_at === null && s.cashier === staff.full_name,
  );
  if (!active) return null;
  return {
    id: active.id,
    cashier: active.cashier,
    opened_at: active.opened_at,
    opening_cash: active.opening_cash,
  };
}

export function requireActiveShiftForCashier(
  staff: PosSession,
): AdminShiftRecord {
  const store = getRuntimeStore();
  const active = store.shifts.find(
    (s) => s.closed_at === null && s.cashier === staff.full_name,
  );
  if (!active) {
    throw new ApiException(
      "conflict",
      "Kasir wajib membuka shift terlebih dahulu sebelum memproses transaksi.",
      409,
    );
  }
  return active;
}

export async function openPosShift(
  session: PosSession | null,
  raw: unknown,
): Promise<PosActiveShiftView> {
  const staff = assertStaff(session);
  if (staff.role !== "kasir") {
    throw new ApiException(
      "forbidden",
      "Hanya Kasir yang membuka shift kas.",
      403,
    );
  }
  const { opening_cash } = openShiftSchema.parse(raw);
  const store = getRuntimeStore();
  const existing = store.shifts.find(
    (s) => s.closed_at === null && s.cashier === staff.full_name,
  );
  if (existing) {
    throw new ApiException(
      "conflict",
      "Kamu masih memiliki shift yang sedang berjalan.",
      409,
    );
  }

  const shift: AdminShiftRecord = {
    id: randomUUID(),
    cashier_id: staff.employee_id,
    cashier: staff.full_name,
    opened_at: Date.now(),
    closed_at: null,
    opening_cash,
    expected_cash: opening_cash,
    physical_cash: null,
    cash_diff: null,
    note: "",
  };
  store.shifts.push(shift);
  await persistShiftInsert(shift);
  return {
    id: shift.id,
    cashier: shift.cashier,
    opened_at: shift.opened_at,
    opening_cash: shift.opening_cash,
  };
}

/**
 * Blind Close: menghitung expected_cash dan cash_diff di server lalu menutup shift.
 * Response ke kasir TIDAK mengembalikan expected_cash maupun cash_diff.
 */
export async function closePosShift(
  session: PosSession | null,
  raw: unknown,
): Promise<{ id: string; closed_at: number; message: string }> {
  const staff = assertStaff(session);
  if (staff.role !== "kasir") {
    throw new ApiException(
      "forbidden",
      "Hanya Kasir yang menutup shift kas.",
      403,
    );
  }
  const { physical_cash, note } = closeShiftSchema.parse(raw);
  const store = getRuntimeStore();

  const shift = store.shifts.find(
    (s) => s.closed_at === null && s.cashier === staff.full_name,
  );
  if (!shift) {
    throw new ApiException("not_found", "Tidak ada shift terbuka.", 404);
  }

  const cashSales = store.orders
    .filter(
      (o) =>
        o.payment_method === "cash" &&
        o.status !== "pending_payment" &&
        o.status !== "cancelled" &&
        (o.shift_id === shift.id ||
          new Date(o.paid_at ?? o.created_at).getTime() >= shift.opened_at),
    )
    .reduce((acc, o) => acc + o.total, 0);

  shift.expected_cash = shift.opening_cash + cashSales;
  shift.physical_cash = physical_cash;
  shift.cash_diff = physical_cash - shift.expected_cash;
  shift.note = note ?? "";
  shift.closed_at = Date.now();
  await persistShiftClose(shift);

  return {
    id: shift.id,
    closed_at: shift.closed_at,
    message:
      "Shift berhasil ditutup. Laporan kas dikirim ke Admin untuk diaudit.",
  };
}

export async function reportPosWaste(
  session: PosSession | null,
  raw: unknown,
): Promise<AdminWasteRecord> {
  const staff = assertStaff(session);
  const { ingredient_id, qty, reason } = reportWasteSchema.parse(raw);
  const store = getRuntimeStore();
  const ing = store.ingredients.find((i) => i.id === ingredient_id);
  if (!ing) {
    throw new ApiException("not_found", "Bahan baku tidak ditemukan.", 404);
  }
  if (qty > ing.quantity) {
    throw new ApiException(
      "validation_failed",
      `Jumlah melebihi sisa stok (${ing.quantity} ${ing.unit}).`,
      400,
    );
  }

  const record: AdminWasteRecord = {
    id: randomUUID(),
    ts: Date.now(),
    reported_by: staff.full_name,
    ingredient_id: ing.id,
    qty,
    reason,
    status: "pending",
  };
  store.waste.push(record);
  await persistWasteInsert(record);
  return record;
}

export function verifySupervisorPin(pin: string): {
  authorized_by: string;
  role: "owner" | "head_barista";
} {
  if (!/^\d{6}$/.test(pin)) {
    throw new ApiException(
      "validation_failed",
      "PIN otorisasi harus tepat 6 digit angka.",
      400,
    );
  }
  const supervisor = getRuntimeStore().users.find(
    (u) =>
      u.is_active &&
      (u.role === "owner" || u.role === "head_barista") &&
      verifySecret(pin, u.pin_hash),
  );
  if (
    !supervisor ||
    (supervisor.role !== "owner" && supervisor.role !== "head_barista")
  ) {
    throw new ApiException(
      "forbidden",
      "PIN otorisasi salah atau bukan milik Head Barista / Owner.",
      403,
    );
  }
  return { authorized_by: supervisor.name, role: supervisor.role };
}
