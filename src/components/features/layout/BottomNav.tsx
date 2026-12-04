import Link from "next/link";

const ITEMS = [
  { href: "/", label: "Beranda", icon: "🏠" },
  { href: "/#menu", label: "Menu", icon: "☕" },
  { href: "/pesanan", label: "Pesanan", icon: "🧾" },
  { href: "/#lokasi", label: "Info", icon: "📍" },
];

export function BottomNav() {
  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-30 flex border-t border-latte bg-cream sm:hidden"
    >
      {ITEMS.map((item) => (
        <Link
          key={item.label}
          href={item.href}
          className="flex flex-1 flex-col items-center py-2 text-xs font-semibold text-coffee-700"
        >
          <span aria-hidden className="text-lg">
            {item.icon}
          </span>
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
