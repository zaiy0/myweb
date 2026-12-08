import { AdminLogin } from "@/components/features/admin/AdminLogin";
import { AdminShell } from "@/components/features/admin/AdminShell";
import { canAccessAdmin, getAdminSession } from "@/lib/adminAuth";
import { isGoogleOAuthConfigured } from "@/lib/googleAuth";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./admin.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kopi Kami – Admin Control Center",
  description: "Back-Office untuk Owner dan Manager (Head Barista) Kopi Kami.",
};

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await getAdminSession();
  if (!session || !canAccessAdmin(session)) {
    return <AdminLogin googleConfigured={isGoogleOAuthConfigured()} />;
  }

  return <AdminShell session={session}>{children}</AdminShell>;
}
