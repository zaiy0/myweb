import { AdminInventoryView } from "@/components/web-admin/InventoryManager";
import { canAccessAdmin, getAdminSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { listAdminInventory } from "@/server/services/web-admin/adminService";

export const dynamic = "force-dynamic";

export default async function AdminInventoryPage() {
  const session = await getAdminSession();
  if (!canAccessAdmin(session)) return null;
  await hydrateFromDatabase();
  const { ingredients, waste } = listAdminInventory(session);
  return (
    <AdminInventoryView
      initialIngredients={ingredients}
      initialWaste={waste}
    />
  );
}
