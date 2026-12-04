import { CartDialog } from "@/components/features/cart/CartDialog";
import { BottomNav } from "@/components/features/layout/BottomNav";
import { Footer } from "@/components/features/layout/Footer";
import { Header } from "@/components/features/layout/Header";
import { StoreProvider } from "@/components/features/store/StoreProvider";
import { IconSprite } from "@/components/ui/Icons";
import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans } from "next/font/google";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  weight: ["600", "800"],
  variable: "--font-bricolage",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Kopi Kami – Pesan kopi, ambil di kelas kami",
  description:
    "Pilih menu, atur suhu dan gula, lalu ambil tanpa antre di kasir.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id" className={`${bricolage.variable} ${dmSans.variable}`}>
      <body>
        <div className="kk-bg" />
        <IconSprite />
        <StoreProvider>
          <Header />
          <main className="kk-wrap kk-main">{children}</main>
          <Footer />
          <BottomNav />
          <CartDialog />
        </StoreProvider>
      </body>
    </html>
  );
}
