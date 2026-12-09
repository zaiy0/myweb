"use client";

import { useStore } from "@/components/web-pembeli/context/CustomerStoreProvider";
import { useEffect, useState } from "react";

type NavKey = "home" | "menu" | "ord" | "info";

export function BottomNav() {
  const { cartCount, cartBumpKey, openCart } = useStore();
  const [active, setActive] = useState<NavKey>("home");

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const map: [string, NavKey][] = [
      ["home", "home"],
      ["menu", "menu"],
      ["faq", "info"],
      ["lokasi", "info"],
    ];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const found = map.find(([id]) => id === entry.target.id);
            if (found) setActive(found[1]);
          }
        }
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    for (const [id] of map) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  return (
    <nav className="kk-bnav kk-glass" aria-label="Navigasi bawah">
      <a href="#home" className={active === "home" ? "on" : ""}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" fill="currentColor" />
        </svg>
        <span>Beranda</span>
      </a>
      <a href="#menu" className={active === "menu" ? "on" : ""}>
        <svg aria-hidden="true">
          <use href="#cup" />
        </svg>
        <span>Menu</span>
      </a>
      <button
        key={`bnav-cart-${cartBumpKey}`}
        type="button"
        data-cart-target="mobile"
        className={cartBumpKey > 0 ? "kk-cart-bump" : undefined}
        onClick={() => openCart("list")}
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
        <span>Keranjang</span>
        {cartCount > 0 && <b>{cartCount}</b>}
      </button>
      <a href="#lokasi" className={active === "info" ? "on" : ""}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle
            cx="12"
            cy="12"
            r="9"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path
            d="M12 11v6M12 7.5v.5"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
        <span>Info</span>
      </a>
    </nav>
  );
}
