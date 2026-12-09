import { AdminUsersView } from "@/components/web-admin/UserManager";
import { getAdminSession, isOwnerSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { listAdminUsers } from "@/server/services/web-admin/adminService";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const session = await getAdminSession();
  if (!session) return null;
  if (!isOwnerSession(session)) {
    redirect("/admin/dashboard");
  }
  await hydrateFromDatabase();
  return <AdminUsersView initialUsers={listAdminUsers(session)} />;
}
