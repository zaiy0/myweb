"use client";

import { CartDialog } from "@/components/features/cart/CartDialog";
import { BottomNav } from "@/components/features/layout/BottomNav";
import { Footer } from "@/components/features/layout/Footer";
import { Header } from "@/components/features/layout/Header";
import { StoreProvider } from "@/components/features/store/StoreProvider";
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
    </StoreProvider>
  );
}
