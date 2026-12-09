import { AdminReportsView } from "@/components/web-admin/ReportsAnalytics";
import { canAccessAdmin, getAdminSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import {
  getAdminSalesReport,
  getAdminShiftsReport,
} from "@/server/services/web-admin/adminService";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const session = await getAdminSession();
  if (!canAccessAdmin(session)) return null;
  await hydrateFromDatabase();
  const sales = getAdminSalesReport(session, "today");
  const shifts = getAdminShiftsReport(session, "today");
  return <AdminReportsView initialSales={sales} initialShifts={shifts} />;
}
