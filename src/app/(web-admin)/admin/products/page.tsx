import { AdminProductsView } from "@/components/web-admin/ProductManager";
import { canAccessAdmin, getAdminSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { listAdminProducts } from "@/server/services/web-admin/adminService";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const session = await getAdminSession();
  if (!canAccessAdmin(session)) return null;
  await hydrateFromDatabase();
  const { products, ingredients } = listAdminProducts(session);
  return (
    <AdminProductsView
      initialProducts={products}
      initialIngredients={ingredients}
    />
  );
}
