"use client";

import { CartDialog } from "@/components/web-pembeli/cart/CartDialog";
import { CartFlyOverlay } from "@/components/web-pembeli/cart/CartFlyOverlay";
import { BottomNav } from "@/components/web-pembeli/layout/BottomNav";
import { Footer } from "@/components/web-pembeli/layout/Footer";
import { Header } from "@/components/web-pembeli/layout/Header";
import { StoreProvider } from "@/components/web-pembeli/context/CustomerStoreProvider";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (pathname?.startsWith("/pos") || pathname?.startsWith("/admin")) {
    return <>{children}</>;
  }

  return (
    <StoreProvider>
      <Header />
      <main className="kk-wrap kk-main">{children}</main>
      <Footer />
      <BottomNav />
      <CartDialog />
      <CartFlyOverlay />
    </StoreProvider>
  );
}
