import { PromoManager } from "@/components/web-admin/PromoManager";
import { canAccessAdmin, getAdminSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { listAdminPromos } from "@/server/services/web-admin/adminService";

export const dynamic = "force-dynamic";

export default async function AdminPromosPage() {
  const session = await getAdminSession();
  if (!canAccessAdmin(session)) return null;
  await hydrateFromDatabase();
  const { promos, promo_products } = listAdminPromos(session);
  return (
    <PromoManager
      initialPromos={promos}
      initialPromoProducts={promo_products}
    />
  );
}
