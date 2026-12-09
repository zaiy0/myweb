"use client";

import { useStore } from "@/components/web-pembeli/context/CustomerStoreProvider";
import { ProductArtwork } from "@/components/shared/Icons";
import { getProductVisual } from "@/lib/catalogFallback";
import type { CSSProperties } from "react";

export function CartFlyOverlay() {
  const { flyItems } = useStore();
  if (flyItems.length === 0) return null;

  return (
    <div className="kk-fly-layer" aria-hidden="true">
      {flyItems.map((item) => {
        const visual = getProductVisual(item.productName);
        const dx = item.targetX - item.startX;
        const dy = item.targetY - item.startY;

        const style = {
          left: `${item.startX}px`,
          top: `${item.startY}px`,
          "--h": visual.hue,
          "--end-x": `${dx}px`,
          "--end-y": `${dy}px`,
        } as CSSProperties;

        return (
          <div key={item.id} className="kk-fly-x" style={style}>
            <div className="kk-fly-y">
              <div className="kk-fly-body">
                <div className="kk-fly-thumb">
                  <ProductArtwork visual={visual} fit="slice" />
                </div>
                {item.qty > 1 && <span className="kk-fly-qty">+{item.qty}</span>}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
