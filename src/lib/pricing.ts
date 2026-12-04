import type { Promo } from "@/types";

/** Fungsi murni: dipakai server (otoritatif) dan client (pratinjau di modal). */
export function calculateUnitPrice(
  basePrice: number,
  toppingPrices: number[],
): number {
  return basePrice + toppingPrices.reduce((sum, price) => sum + price, 0);
}

export function calculateLineTotal(unitPrice: number, quantity: number): number {
  return unitPrice * quantity;
}

export function calculateDiscount(subtotal: number, promo: Promo | null): number {
  if (!promo) return 0;
  const raw =
    promo.discountType === "PERCENT"
      ? Math.floor((subtotal * promo.value) / 100)
      : promo.value;
  return Math.min(raw, subtotal);
}
