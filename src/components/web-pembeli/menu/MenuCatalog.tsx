"use client";

import { useStore } from "@/components/web-pembeli/context/CustomerStoreProvider";
import { ProductArtwork } from "@/components/shared/Icons";
import { getProductVisual } from "@/lib/catalogFallback";
import { fmtRp } from "@/lib/format";
import type { ApiSchemas } from "@/types/api";
import type { CSSProperties } from "react";
import { useState } from "react";

const CATEGORY_ICONS: Record<string, string> = {
  Semua: "#i-all",
  Kopi: "#cup",
  "Non-kopi": "#i-cold",
  "Non-Kopi": "#i-cold",
  Snack: "#i-cake",
};

export function MenuSection({ menu }: { menu: ApiSchemas["MenuResponse"] }) {
  const { openProduct } = useStore();
  const [activeCat, setActiveCat] = useState("Semua");
  const [query, setQuery] = useState("");

  const catNameById = new Map(
    menu.categories.map((c) => [c.id ?? "", c.name ?? ""]),
  );

  const tabs = [
    "Semua",
    ...menu.categories.map((c) => c.name ?? "").filter(Boolean),
  ];

  const q = query.trim().toLowerCase();
  const filtered = menu.products.filter((product) => {
    const catName = catNameById.get(product.category_id ?? "") ?? "";
    const matchCat = activeCat === "Semua" || catName === activeCat;
    const matchQuery =
      !q ||
      `${product.name} ${product.description ?? ""}`.toLowerCase().includes(q);
    return matchCat && matchQuery;
  });

  return (
    <section className="kk-sec" id="menu">
      <nav className="kk-crumb" aria-label="Breadcrumb">
        <ol>
          <li>
            <a href="#top">Beranda</a>
          </li>
          {activeCat === "Semua" ? (
            <li aria-current="page">Menu</li>
          ) : (
            <>
              <li>
                <a
                  href="#menu"
                  onClick={(e) => {
                    e.preventDefault();
                    setActiveCat("Semua");
                  }}
                >
                  Menu
                </a>
              </li>
              <li aria-current="page">{activeCat}</li>
            </>
          )}
        </ol>
      </nav>

      <div
        className="kk-head"
        style={{ justifyContent: "center", textAlign: "center" }}
      >
        <div>
          <h2>Menu kami</h2>
          <p className="kk-sub">
            Pilih kategori, lalu ketuk menu untuk mengatur pesananmu.
          </p>
        </div>
      </div>

      <div className="kk-tabs" role="group" aria-label="Kategori menu">
        {tabs.map((cat) => (
          <button
            key={cat}
            type="button"
            aria-pressed={activeCat === cat}
            onClick={() => setActiveCat(cat)}
          >
            <span className="kk-ic">
              <svg aria-hidden="true">
                <use href={CATEGORY_ICONS[cat] ?? "#cup"} />
              </svg>
            </span>
            {cat}
          </button>
        ))}
      </div>

      <label className="kk-srch">
        <input
          type="search"
          className="kk-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari menu, misalnya matcha"
          aria-label="Cari menu"
        />
      </label>

      <div className="kk-grid" aria-live="polite">
        {filtered.length === 0 ? (
          <p className="kk-sub">
            Tidak ada menu yang cocok. Coba kata kunci lain.
          </p>
        ) : (
          filtered.map((product) => {
            const visual = getProductVisual(product.name);
            return (
              <button
                key={product.id}
                type="button"
                className="kk-card"
                disabled={!product.available}
                onClick={(e) =>
                  openProduct(
                    product,
                    e.currentTarget.querySelector<HTMLElement>(".kk-ph") ??
                      e.currentTarget,
                  )
                }
              >
                <span
                  className="kk-ph"
                  style={{ "--h": visual.hue } as CSSProperties}
                >
                  <ProductArtwork visual={visual} />
                </span>
                <span className="kk-cb">
                  <span className="kk-nm">{product.name}</span>
                  <span className="kk-ds">{product.description}</span>
                  <span className="kk-row">
                    <span className="kk-price">{fmtRp(product.base_price)}</span>
                    <span className="kk-add">
                      {product.available ? "Pesan" : "Habis"}
                    </span>
                  </span>
                </span>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
