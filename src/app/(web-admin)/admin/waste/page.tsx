import { WasteManager } from "@/components/web-admin/WasteManager";
import { canAccessAdmin, getAdminSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { listAdminInventory } from "@/server/services/web-admin/adminService";

export const dynamic = "force-dynamic";

export default async function AdminWastePage() {
  const session = await getAdminSession();
  if (!canAccessAdmin(session)) return null;
  await hydrateFromDatabase();
  const { ingredients, waste } = listAdminInventory(session);
  return (
    <WasteManager initialIngredients={ingredients} initialWaste={waste} />
  );
}
