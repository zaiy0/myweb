import { AdminInventoryView } from "@/components/features/admin/AdminInventoryView";
import { canAccessAdmin, getAdminSession } from "@/lib/adminAuth";
import { listAdminInventory } from "@/services/adminService";

export const dynamic = "force-dynamic";

export default async function AdminInventoryPage() {
  const session = await getAdminSession();
  if (!canAccessAdmin(session)) return null;
  const { ingredients, waste } = listAdminInventory(session);
  return (
    <AdminInventoryView
      initialIngredients={ingredients}
      initialWaste={waste}
    />
  );
}
