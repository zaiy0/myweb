import type { AdminRole } from "@/types/api";

export function fmtRp(n: number): string {
  return `${n < 0 ? "-" : ""}Rp ${Math.abs(Math.round(n)).toLocaleString("id-ID")}`;
}

export function fmtDec(n: number): string {
  return (Math.round(n * 100) / 100).toLocaleString("id-ID");
}

export function fmtDateTime(ts: number): string {
  const d = new Date(ts);
  return `${d.toLocaleDateString("id-ID", { day: "numeric", month: "short" })} ${d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`;
}

export function parseMoney(raw: string): number {
  const x = parseFloat(String(raw).replace(/[^\d,-]/g, "").replace(",", "."));
  return Number.isNaN(x) ? 0 : x;
}

export function parseDecimal(raw: string): number {
  const x = parseFloat(String(raw).replace(",", "."));
  return Number.isNaN(x) ? 0 : x;
}

export const ROLE_LABEL: Record<AdminRole, string> = {
  owner: "Owner",
  head_barista: "Head Barista",
  barista: "Barista",
  kasir: "Kasir",
};
