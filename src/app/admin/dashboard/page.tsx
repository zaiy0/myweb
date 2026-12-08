import { AdminDashboardView } from "@/components/features/admin/AdminDashboardView";
import { canAccessAdmin, getAdminSession } from "@/lib/adminAuth";
import { getAdminDashboard } from "@/services/adminService";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  const session = await getAdminSession();
  if (!canAccessAdmin(session)) return null;
  const data = getAdminDashboard(session);
  return <AdminDashboardView initialData={data} />;
}
