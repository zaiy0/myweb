import { fmtQty, fmtRp, formatHM } from "@/lib/format";
import type { StockLogRecord } from "@/services/posStore";
import type { ApiSchemas } from "@/types/api";

export { fmtQty, fmtRp, formatHM };

export type StaffOrderView = ApiSchemas["StaffOrder"] & {
  pickup_time?: string | null;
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

export function formatElapsed(
  startIso: string,
  endIso?: string,
): { text: string; isLate: boolean } {
  const start = new Date(startIso).getTime();
  const end = endIso ? new Date(endIso).getTime() : Date.now();
  const mins = Math.max(0, Math.round((end - start) / 60000));
  return {
    text: `${formatHM(startIso)} – ${endIso ? formatHM(endIso) : "sekarang"} (${mins} mnt)`,
    isLate: !endIso && mins >= 10,
  };
}
