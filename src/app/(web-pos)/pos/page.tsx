import { PosApp } from "@/components/web-pos/PosWorkspace";
import { PosLogin } from "@/components/web-pos/PosLoginForm";
import { getPosSession, isGoogleOAuthConfigured } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { getV1Menu } from "@/server/services/web-pembeli/customerMenuService";
import type { Metadata } from "next";
import "./pos.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Kopi Kami POS – Kasir dan Barista",
  description: "Papan pesanan kasir, barista, dan stok bahan Kopi Kami.",
};

export default async function PosPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; auth_error?: string }>;
}) {
  const session = await getPosSession();
  if (!session) {
    const params = await searchParams;
    return (
      <PosLogin
        googleConfigured={isGoogleOAuthConfigured()}
        errorCode={params.error ?? params.auth_error}
      />
    );
  }

  await hydrateFromDatabase();
  const menu = await getV1Menu();
  return <PosApp session={session} initialMenu={menu} />;
}
