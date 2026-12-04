import { CartButton } from "@/components/features/cart/CartButton";
import { STORE_INFO } from "@/lib/constants";
import Link from "next/link";

const NAV_LINKS = [
  { href: "/#favorit", label: "Favorit" },
  { href: "/#menu", label: "Menu" },
  { href: "/#faq", label: "FAQ" },
  { href: "/#lokasi", label: "Lokasi" },
];

export function Header() {
  return (
    <header className="sticky top-0 z-30 border-b border-latte bg-cream/90 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
        <Link href="/" className="text-xl font-extrabold text-coffee-700">
          ☕ {STORE_INFO.name}
        </Link>
        <nav className="hidden gap-5 text-sm font-semibold sm:flex">
          {NAV_LINKS.map((link) => (
            <Link key={link.href} href={link.href} className="hover:text-coffee-500">
              {link.label}
            </Link>
          ))}
          <Link href="/pesanan" className="hover:text-coffee-500">
            Pesanan saya
          </Link>
        </nav>
        <CartButton />
      </div>
    </header>
  );
}
