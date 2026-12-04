import { PosApp } from "@/components/features/pos/PosApp";
import { PosLogin } from "@/components/features/pos/PosLogin";
import { getPosSession, isGoogleOAuthConfigured } from "@/lib/googleAuth";
import { getV1Menu } from "@/services/v1MenuService";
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
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getPosSession();
  if (!session) {
    const { error } = await searchParams;
    return (
      <PosLogin
        googleConfigured={isGoogleOAuthConfigured()}
        errorCode={error}
      />
    );
  }

  const menu = await getV1Menu();
  return <PosApp session={session} initialMenu={menu} />;
}
