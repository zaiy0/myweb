import { AdminReportsView } from "@/components/features/admin/AdminReportsView";
import { canAccessAdmin, getAdminSession } from "@/lib/adminAuth";
import {
  getAdminSalesReport,
  getAdminShiftsReport,
} from "@/services/adminService";

export const dynamic = "force-dynamic";

export default async function AdminReportsPage() {
  const session = await getAdminSession();
  if (!canAccessAdmin(session)) return null;
  const sales = getAdminSalesReport(session, "today");
  const shifts = getAdminShiftsReport(session, "today");
  return <AdminReportsView initialSales={sales} initialShifts={shifts} />;
}
