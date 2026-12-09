import { verifySecret } from "@/lib/adminAuth";
import { ApiException } from "@/lib/apiResponse";
import type { PosSession } from "@/lib/googleAuth";
import {
  getAdminStore,
  type AdminShiftRecord,
  type AdminWasteRecord,
} from "@/services/adminStore";
import { getSharedStore } from "@/services/posStore";
import { z } from "zod";

export const openShiftSchema = z.object({
  opening_cash: z.number().int().min(0, "Modal awal minimal 0."),
});

export const closeShiftSchema = z.object({
  physical_cash: z.number().int().min(0, "Uang fisik minimal 0."),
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
  const store = getAdminStore();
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

export function openPosShift(
  session: PosSession | null,
  raw: unknown,
): PosActiveShiftView {
  const staff = assertStaff(session);
  if (staff.role !== "kasir") {
    throw new ApiException("forbidden", "Hanya Kasir yang membuka shift kas.", 403);
  }
  const { opening_cash } = openShiftSchema.parse(raw);
  const store = getAdminStore();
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
    id: `sh-${Date.now()}`,
    cashier: staff.full_name,
    opened_at: Date.now(),
    closed_at: null,
    opening_cash,
    expected_cash: opening_cash,
    physical_cash: null,
  };
  store.shifts.push(shift);
  return {
    id: shift.id,
    cashier: shift.cashier,
    opened_at: shift.opened_at,
    opening_cash: shift.opening_cash,
  };
}

/**
 * Blind Close: menghitung expected_cash di server lalu menutup shift.
 * Response ke kasir TIDAK mengembalikan expected_cash maupun selisih.
 */
export function closePosShift(
  session: PosSession | null,
  raw: unknown,
): { id: string; closed_at: number; message: string } {
  const staff = assertStaff(session);
  if (staff.role !== "kasir") {
    throw new ApiException("forbidden", "Hanya Kasir yang menutup shift kas.", 403);
  }
  const { physical_cash } = closeShiftSchema.parse(raw);
  const adminStore = getAdminStore();
  const shared = getSharedStore();

  const shift = adminStore.shifts.find(
    (s) => s.closed_at === null && s.cashier === staff.full_name,
  );
  if (!shift) {
    throw new ApiException("not_found", "Tidak ada shift terbuka.", 404);
  }

  const cashSales = shared.orders
    .filter(
      (o) =>
        o.payment_method === "cash" &&
        o.status !== "pending_payment" &&
        o.status !== "cancelled" &&
        new Date(o.paid_at ?? o.created_at).getTime() >= shift.opened_at,
    )
    .reduce((acc, o) => acc + o.total, 0);

  shift.expected_cash = shift.opening_cash + cashSales;
  shift.physical_cash = physical_cash;
  shift.closed_at = Date.now();

  return {
    id: shift.id,
    closed_at: shift.closed_at,
    message: "Shift berhasil ditutup. Laporan kas dikirim ke Admin untuk diaudit.",
  };
}

/** Kirim laporan waste dari POS ke antrean persetujuan Admin (/admin/inventory) */
export function reportPosWaste(
  session: PosSession | null,
  raw: unknown,
): AdminWasteRecord {
  const staff = assertStaff(session);
  const { ingredient_id, qty, reason } = reportWasteSchema.parse(raw);
  const shared = getSharedStore();
  const ing = shared.ingredients.find((i) => i.id === ingredient_id);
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
    id: `w-${Date.now()}`,
    ts: Date.now(),
    reported_by: staff.full_name,
    ingredient_id: ing.id,
    qty,
    reason,
    status: "pending",
  };
  getAdminStore().waste.push(record);
  return record;
}

/** Verifikasi PIN 6 digit milik Owner atau Head Barista untuk otorisasi Void */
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
  const supervisor = getAdminStore().users.find(
    (u) =>
      u.is_active &&
      (u.role === "owner" || u.role === "head_barista") &&
      verifySecret(pin, u.pin_hash),
  );
  if (!supervisor || (supervisor.role !== "owner" && supervisor.role !== "head_barista")) {
    throw new ApiException(
      "forbidden",
      "PIN otorisasi salah atau bukan milik Head Barista / Owner.",
      403,
    );
  }
  return { authorized_by: supervisor.name, role: supervisor.role };
}
