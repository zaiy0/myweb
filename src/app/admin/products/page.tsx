import { AdminProductsView } from "@/components/features/admin/AdminProductsView";
import { canAccessAdmin, getAdminSession } from "@/lib/adminAuth";
import { listAdminProducts } from "@/services/adminService";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage() {
  const session = await getAdminSession();
  if (!canAccessAdmin(session)) return null;
  const { products, ingredients } = listAdminProducts(session);
  return (
    <AdminProductsView
      initialProducts={products}
      initialIngredients={ingredients}
    />
  );
}
