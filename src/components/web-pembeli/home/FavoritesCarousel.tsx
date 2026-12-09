"use client";

import { useStore } from "@/components/web-pembeli/context/CustomerStoreProvider";
import { ProductArtwork } from "@/components/shared/Icons";
import { getProductVisual, PROMO_CARDS } from "@/lib/catalogFallback";
import { fmtRp } from "@/lib/format";
import type { ApiSchemas } from "@/types/api";
import type { CSSProperties } from "react";
import { useRef } from "react";

export function FavoritesCarousel({
  products,
}: {
  products: ApiSchemas["Product"][];
}) {
  const { openProduct, applyPromo, openCart } = useStore();
  const trackRef = useRef<HTMLDivElement>(null);

  const featured = products.filter((p) => getProductVisual(p.name).isFeatured);
  const byIndex = (idx: number) => featured[idx] ?? products[idx];

  // Urutan selang-seling promo & produk favorit sesuai HTML Kopi Kami
  const slides: (
    | { kind: "promo"; idx: number }
    | { kind: "product"; product: ApiSchemas["Product"] }
  )[] = [
    { kind: "promo", idx: 0 },
    ...(byIndex(0) ? [{ kind: "product" as const, product: byIndex(0) }] : []),
    ...(byIndex(2) ? [{ kind: "product" as const, product: byIndex(2) }] : []),
    { kind: "promo", idx: 1 },
    ...(byIndex(1) ? [{ kind: "product" as const, product: byIndex(1) }] : []),
    { kind: "promo", idx: 2 },
    ...(byIndex(3) ? [{ kind: "product" as const, product: byIndex(3) }] : []),
  ];

  const scrollBy = (dir: number) => {
    trackRef.current?.scrollBy({ left: 280 * dir, behavior: "smooth" });
  };

  const handlePromoClick = async (code: string) => {
    if (code) {
      await applyPromo(code);
      openCart("list");
    } else {
      document.getElementById("menu")?.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section className="kk-sec" id="favorit">
      <div className="kk-fav">
        <div>
          <h2>Favorit &amp; promo</h2>
          <p className="kk-sub">Menu pilihan dan penawaran terbaru untukmu.</p>
          <div className="kk-arrows">
            <button
              className="kk-ib"
              type="button"
              onClick={() => scrollBy(-1)}
              aria-label="Geser ke kiri"
            >
              ←
            </button>
            <button
              className="kk-ib"
              type="button"
              onClick={() => scrollBy(1)}
              aria-label="Geser ke kanan"
            >
              →
            </button>
          </div>
        </div>

        <div
          className="kk-car"
          ref={trackRef}
          tabIndex={0}
          aria-label="Menu favorit"
        >
          {slides.map((slide, index) => {
            if (slide.kind === "promo") {
              const promo = PROMO_CARDS[slide.idx];
              return (
                <button
                  key={`promo-${index}`}
                  className="kk-promo"
                  type="button"
                  onClick={() => handlePromoClick(promo.code)}
                >
                  <i>Promo</i>
                  <b>{promo.title}</b>
                  <span>{promo.desc}</span>
                  {promo.code && <em>{promo.code}</em>}
                </button>
              );
            }
            const visual = getProductVisual(slide.product.name);
            return (
              <button
                key={`prod-${slide.product.id}`}
                className="kk-circ"
                type="button"
                disabled={!slide.product.available}
                onClick={(e) =>
                  openProduct(
                    slide.product,
                    e.currentTarget.querySelector<HTMLElement>(".kk-ph") ??
                      e.currentTarget,
                  )
                }
              >
                <span
                  className="kk-ph"
                  style={{ "--h": visual.hue } as CSSProperties}
                >
                  <ProductArtwork visual={visual} fit="slice" />
                </span>
                <b>{slide.product.name}</b>
                <span className="kk-price">{fmtRp(slide.product.base_price)}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
