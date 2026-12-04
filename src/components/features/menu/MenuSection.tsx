"use client";

import { ProductCard } from "@/components/features/menu/ProductCard";
import { ProductCustomizer } from "@/components/features/menu/ProductCustomizer";
import { Section } from "@/components/ui/Section";
import type { Menu, Product } from "@/types";
import { useState } from "react";

const CATEGORY_EMOJI: Record<string, string> = {
  Kopi: "☕",
  "Non-Kopi": "🍵",
  Snack: "🥐",
};

const ALL = "ALL";

export function MenuSection({ menu }: { menu: Menu }) {
  const [activeCategory, setActiveCategory] = useState<string>(ALL);
  const [selected, setSelected] = useState<Product | null>(null);

  const emojiOf = (product: Product) =>
    CATEGORY_EMOJI[
      menu.categories.find((c) => c.id === product.categoryId)?.name ?? ""
    ] ?? "☕";

  const featured = menu.products.filter((product) => product.isFeatured);
  const visible =
    activeCategory === ALL
      ? menu.products
      : menu.products.filter((p) => String(p.categoryId) === activeCategory);

  const tabs = [
    { id: ALL, name: "Semua" },
    ...menu.categories.map((c) => ({ id: String(c.id), name: c.name })),
  ];

  return (
    <>
      <Section
        id="favorit"
        title="Favorit & promo"
        subtitle="Menu pilihan dan penawaran terbaru untukmu."
      >
        <p className="mb-4 rounded-2xl bg-coffee-600 px-4 py-3 text-sm text-white">
          Pakai kode <strong>SELA10</strong> di keranjang untuk diskon 10%.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {featured.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              emoji={emojiOf(product)}
              onSelect={setSelected}
            />
          ))}
        </div>
      </Section>

      <Section
        id="menu"
        title="Menu kami"
        subtitle="Pilih kategori, lalu ketuk menu untuk mengatur pesananmu."
      >
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1" role="tablist">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeCategory === tab.id}
              onClick={() => setActiveCategory(tab.id)}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                activeCategory === tab.id
                  ? "bg-coffee-600 text-white"
                  : "bg-latte text-coffee-700 hover:bg-latte/70"
              }`}
            >
              {tab.name}
            </button>
          ))}
        </div>
        {visible.length === 0 ? (
          <p className="text-coffee-700">Belum ada menu di kategori ini.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {visible.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                emoji={emojiOf(product)}
                onSelect={setSelected}
              />
            ))}
          </div>
        )}
      </Section>

      <ProductCustomizer
        product={selected}
        options={menu.options}
        onClose={() => setSelected(null)}
      />
    </>
  );
}
