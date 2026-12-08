import { AdminUsersView } from "@/components/features/admin/AdminUsersView";
import { getAdminSession, isOwnerSession } from "@/lib/adminAuth";
import { listAdminUsers } from "@/services/adminService";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const session = await getAdminSession();
  if (!session) return null;
  if (!isOwnerSession(session)) {
    redirect("/admin/dashboard");
  }
  const users = listAdminUsers(session);
  return <AdminUsersView initialUsers={users} />;
}
