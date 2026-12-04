import { db } from "@/lib/db";
import type { Promo } from "@/types";

interface PromoRow {
  code: string;
  discount_type: Promo["discountType"];
  value: number;
}

export async function findActivePromoByCode(
  code: string,
): Promise<Promo | null> {
  const { rows } = await db.query<PromoRow>(
    "SELECT code, discount_type, value FROM promos WHERE UPPER(code) = UPPER($1) AND is_active",
    [code],
  );
  const row = rows[0];
  if (!row) return null;
  return { code: row.code, discountType: row.discount_type, value: row.value };
}
