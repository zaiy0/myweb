import type { StockLogRecord } from "@/services/posStore";
import type { ApiSchemas } from "@/types/api";

export type StaffOrderView = ApiSchemas["StaffOrder"] & {
  missing_ingredients?: string[];
};

export interface StockSnapshot {
  ingredients: ApiSchemas["Ingredient"][];
  menu_availability: ApiSchemas["MenuAvailability"][];
  movements: StockLogRecord[];
}

export const CANCEL_REASONS = [
  "Pembeli membatalkan",
  "Salah input pesanan",
  "Menu atau bahan habis",
  "Pembayaran gagal atau tidak jadi",
  "Lainnya",
] as const;

export const fmtRp = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;

export const fmtQty = (n: number) =>
  (Math.round(n * 10) / 10).toLocaleString("id-ID");

export function formatHM(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
}

export function formatElapsed(startIso: string, endIso?: string): {
  text: string;
  isLate: boolean;
} {
  const start = new Date(startIso).getTime();
  const end = endIso ? new Date(endIso).getTime() : Date.now();
  const mins = Math.max(0, Math.round((end - start) / 60000));
  return {
    text: `${formatHM(startIso)} – ${endIso ? formatHM(endIso) : "sekarang"} (${mins} mnt)`,
    isLate: !endIso && mins >= 10,
  };
}
