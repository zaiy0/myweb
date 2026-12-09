"use client";

import { useStore } from "@/components/web-pembeli/context/CustomerStoreProvider";
import Link from "next/link";
import { useState } from "react";

const NAV_LINKS = [
  { href: "/#favorit", label: "Favorit" },
  { href: "/#menu", label: "Menu" },
  { href: "/#faq", label: "FAQ" },
  { href: "/#lokasi", label: "Lokasi" },
];

export function Header() {
  const { cartCount, activeOrdersCount, cartBumpKey, openCart, toggleTheme } =
    useStore();
  const [navOpen, setNavOpen] = useState(false);

  return (
    <header id="top" className="kk-header">
      <div className="kk-wrap">
        <div className="kk-bar kk-glass">
          <Link href="/#top" className="kk-brand">
            <span className="kk-logo">
              <svg aria-hidden="true">
                <use href="#cup" />
              </svg>
            </span>
            <span>Kopi Kami</span>
          </Link>

          <nav
            className={`kk-nav ${navOpen ? "open" : ""}`}
            aria-label="Navigasi utama"
          >
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setNavOpen(false)}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="kk-tools">
            <button
              className="kk-ib"
              type="button"
              onClick={toggleTheme}
              aria-label="Ganti tema terang atau gelap"
            >
              ◐
            </button>

            <button
              className="kk-ib kk-open-ord"
              type="button"
              onClick={() => openCart("orders")}
              aria-label="Pesanan saya"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M6 3h12v18l-3-2-3 2-3-2-3 2z"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <path
                  d="M9 8h6M9 12h6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              {activeOrdersCount > 0 && <b>{activeOrdersCount}</b>}
            </button>

            <button
              key={`hdr-cart-${cartBumpKey}`}
              className={`kk-ib kk-open-cart${cartBumpKey > 0 ? " kk-cart-bump" : ""}`}
              type="button"
              data-cart-target="desktop"
              onClick={() => openCart("list")}
              aria-label="Keranjang"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path
                  d="M3 4h2l2.4 11h10.2L20 7H6.2"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="9" cy="20" r="1.7" fill="currentColor" />
                <circle cx="17" cy="20" r="1.7" fill="currentColor" />
              </svg>
              {cartCount > 0 && <b>{cartCount}</b>}
            </button>

            <button
              className="kk-ib kk-nv-btn"
              type="button"
              aria-label="Buka navigasi"
              aria-expanded={navOpen}
              onClick={() => setNavOpen((v) => !v)}
            >
              ☰
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
