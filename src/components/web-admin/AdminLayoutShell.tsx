"use client";

import { ProfileDropdown } from "@/components/shared/ProfileDropdown";
import { ROLE_LABEL } from "@/components/web-admin/adminFormatters";
import type { AdminSession } from "@/types/api";
import { toggleTheme } from "@/lib/theme";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

interface AdminShellProps {
  session: AdminSession;
  children: ReactNode;
}

const NAV_ITEMS = [
  { href: "/admin/dashboard", label: "Ringkasan", icon: "dash", ownerOnly: false },
  { href: "/admin/reports", label: "Laba/Rugi", icon: "chart", ownerOnly: false },
  { href: "/admin/products", label: "Menu dan HPP", icon: "book", ownerOnly: false },
  { href: "/admin/inventory", label: "Stock", icon: "box", ownerOnly: false },
  { href: "/admin/waste", label: "Waste", icon: "waste", ownerOnly: false },
  { href: "/admin/shifts", label: "Tutup Kasir", icon: "shift", ownerOnly: false },
  { href: "/admin/promos", label: "Promo", icon: "tag", ownerOnly: false },
  { href: "/admin/users", label: "Akses dan modul", icon: "users", ownerOnly: true },
] as const;

const PAGE_HEADINGS: Record<string, { title: string; subtitle: string }> = {
  "/admin/dashboard": {
    title: "Ringkasan",
    subtitle: "/admin/dashboard · pantau omzet, HPP, stok & waste real-time",
  },
  "/admin/reports": {
    title: "Laba/Rugi",
    subtitle: "/admin/reports · pendapatan, HPP, margin, dan riwayat transaksi",
  },
  "/admin/products": {
    title: "Menu dan HPP",
    subtitle: "/admin/products · katalog, resep (BOM), dan HPP otomatis",
  },
  "/admin/inventory": {
    title: "Stock",
    subtitle: "/admin/inventory · saldo bahan baku, restock, dan batas minimum",
  },
  "/admin/waste": {
    title: "Waste",
    subtitle: "/admin/waste · laporan bahan rusak, biaya waste, dan persetujuan",
  },
  "/admin/shifts": {
    title: "Tutup Kasir",
    subtitle: "/admin/shifts · audit selisih kas Blind Close per shift kasir",
  },
  "/admin/promos": {
    title: "Promo",
    subtitle: "/admin/promos · kelola kode voucher & menu promo aktif",
  },
  "/admin/users": {
    title: "Akses dan modul",
    subtitle: "/admin/users · akun Owner & Head Barista, PIN 6 digit, & hak akses",
  },
};

function NavIcon({ name }: { name: (typeof NAV_ITEMS)[number]["icon"] }) {
  if (name === "dash") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <g fill="currentColor">
          <rect x="3" y="3" width="8" height="10" rx="2" />
          <rect x="13" y="3" width="8" height="6" rx="2" />
          <rect x="3" y="15" width="8" height="6" rx="2" />
          <rect x="13" y="11" width="8" height="10" rx="2" />
        </g>
      </svg>
    );
  }
  if (name === "book") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (name === "box") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (name === "chart") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M4 20V10M10 20V4M16 20v-7M22 20H2"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (name === "waste") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (name === "shift") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect
          x="3"
          y="6"
          width="18"
          height="13"
          rx="2"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <path
          d="M3 10h18M7 15h4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (name === "tag") {
    return (
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M20 12l-8 8-9-9V4h7l10 8z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <circle cx="8" cy="8" r="1.5" fill="currentColor" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <g fill="currentColor">
        <circle cx="9" cy="8" r="4" />
        <path d="M2 21c0-4 3-6 7-6s7 2 7 6z" />
        <circle cx="17.5" cy="9" r="3" opacity="0.6" />
      </g>
    </svg>
  );
}

export function AdminShell({ session, children }: AdminShellProps) {
  const pathname = usePathname() ?? "/admin/dashboard";
  const isOwner = session.role === "owner";

  const visibleNav = NAV_ITEMS.filter((item) => !item.ownerOnly || isOwner);
  const heading = PAGE_HEADINGS[pathname] ?? PAGE_HEADINGS["/admin/dashboard"]!;

  const handleLogout = async () => {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    window.location.assign("/admin/dashboard");
  };

  return (
    <div className="adm-root adm-shell">
      <aside className="adm-side adm-glass">
        <div className="adm-brand">
          <span className="adm-logo">
            <svg aria-hidden="true">
              <use href="#cup" />
            </svg>
          </span>
          <div>
            <b>Kopi Kami</b>
            <small>Admin Control Center</small>
          </div>
        </div>

        <nav className="adm-nav" aria-label="Menu utama">
          {visibleNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
            >
              <NavIcon name={item.icon} />
              {item.label}
            </Link>
          ))}
        </nav>

        <p className="adm-note">
          Semua endpoint <code>/api/admin/*</code> memeriksa sesi dan role di
          server.
        </p>
      </aside>

      <div className="adm-main">
        <header className="adm-bar adm-glass">
          <div>
            <h1>{heading.title}</h1>
            <small>{heading.subtitle}</small>
          </div>

          <div className="adm-tr">
            <Link href="/pos" className="adm-btn out sm">
              Layar POS
            </Link>
            <Link href="/" className="adm-btn out sm">
              Web Pembeli
            </Link>
            <button
              type="button"
              className="adm-ib"
              onClick={toggleTheme}
              aria-label="Ganti tema terang atau gelap"
            >
              ◐
            </button>
            <ProfileDropdown
              name={session.name}
              roleLabel={ROLE_LABEL[session.role].toUpperCase()}
              email={session.email}
              picture={session.picture}
              stats={[
                {
                  icon: "shield",
                  title: isOwner ? "Akses Penuh (Owner)" : "Akses Manajer",
                  subtitle: isOwner
                    ? "Produk, inventori, laporan, & kelola pengguna"
                    : "Produk, inventori, & persetujuan waste",
                  accent: "brand",
                },
                {
                  icon: "clock",
                  title: "Sesi Admin Aktif",
                  subtitle: `Masuk pukul ${new Date(session.logged_in_at).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`,
                  accent: "ok",
                },
              ]}
              secondaryActionLabel="Ganti Tema"
              onSecondaryAction={toggleTheme}
              onLogout={handleLogout}
            />
          </div>
        </header>

        <nav className="adm-mnav" aria-label="Menu utama (ponsel)">
          {visibleNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
            >
              <NavIcon name={item.icon} />
              {item.label}
            </Link>
          ))}
        </nav>

        <main className="adm-content">{children}</main>

        <footer className="adm-foot adm-glass">
          <span>© {new Date().getFullYear()} Kopi Kami · Admin v2.0</span>
          <span>Tabel dapat digeser ke samping di ponsel.</span>
        </footer>
      </div>
    </div>
  );
}
