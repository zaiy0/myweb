import { BottomNav } from "@/components/features/layout/BottomNav";
import { Footer } from "@/components/features/layout/Footer";
import { Header } from "@/components/features/layout/Header";
import { CartProvider } from "@/components/features/cart/CartProvider";
import { CartSheet } from "@/components/features/cart/CartSheet";
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kopi Kami – Pesan kopi, ambil di kelas kami",
  description:
    "Pilih menu, atur suhu dan gula, lalu ambil tanpa antre di kasir.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>
        <CartProvider>
          <Header />
          <main>{children}</main>
          <Footer />
          <BottomNav />
          <CartSheet />
        </CartProvider>
      </body>
    </html>
  );
}
