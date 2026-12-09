import { AdminDashboardView } from "@/components/web-admin/DashboardOverview";
import { canAccessAdmin, getAdminSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { getAdminDashboard } from "@/server/services/web-admin/adminService";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const session = await getAdminSession();
  if (!canAccessAdmin(session)) return null;
  await hydrateFromDatabase();
  return <AdminDashboardView initialData={getAdminDashboard(session)} />;
}
