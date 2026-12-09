import { AdminLogin } from "@/components/web-admin/AdminLoginForm";
import { AdminShell } from "@/components/web-admin/AdminLayoutShell";
import {
  canAccessAdmin,
  getAdminSession,
  isGoogleOAuthConfigured,
} from "@/server/lib/auth";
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
