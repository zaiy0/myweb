import { ShiftAuditManager } from "@/components/web-admin/ShiftAuditManager";
import { canAccessAdmin, getAdminSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { getAdminShiftsReport } from "@/server/services/web-admin/adminService";

export const dynamic = "force-dynamic";

export default async function AdminShiftsPage() {
  const session = await getAdminSession();
  if (!canAccessAdmin(session)) return null;
  await hydrateFromDatabase();
  const shifts = getAdminShiftsReport(session, "month");
  return <ShiftAuditManager initialShifts={shifts} />;
}
