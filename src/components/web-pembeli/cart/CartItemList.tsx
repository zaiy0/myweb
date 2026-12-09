"use client";

import { useStore } from "@/components/web-pembeli/context/CustomerStoreProvider";
import { ProductArtwork } from "@/components/shared/Icons";
import { getProductVisual } from "@/lib/catalogFallback";
import { fmtRp } from "@/lib/format";
import type { CSSProperties } from "react";
import { useEffect, useState } from "react";

export function CartListView() {
  const {
    cart,
    subtotal,
    promoCode,
    promoDiscount,
    promoMessage,
    total,
    updateQty,
    removeItem,
    applyPromo,
    closeCart,
    setCartView,
  } = useStore();

  const [promoInput, setPromoInput] = useState(promoCode);

  useEffect(() => {
    if (promoCode) setPromoInput(promoCode);
  }, [promoCode]);

  return (
    <div>
      <p style={{ margin: "12px 0 0", fontWeight: 700 }}>Ringkasan pesanan</p>

      {cart.length === 0 ? (
        <p className="kk-sub" style={{ marginTop: "12px" }}>
          Keranjang masih kosong. Pilih menu dulu, ya.
        </p>
      ) : (
        cart.map((item) => {
          const visual = getProductVisual(item.productName);
          return (
            <div key={item.key} className="kk-line">
              <div className="kk-lt">
                <span className="kk-ph" style={{ "--h": visual.hue } as CSSProperties}>
                  <ProductArtwork visual={visual} />
                </span>
              </div>
              <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
                <b>
                  {item.qty}× {item.productName}
                </b>
                {item.optionLabels.length > 0 && (
                  <small style={{ color: "var(--mu)" }}>
                    {item.optionLabels.join(", ")}
                  </small>
                )}
                {item.note && (
                  <small style={{ color: "var(--mu)" }}>
                    <i>Catatan: {item.note}</i>
                  </small>
                )}
                <div className="kk-row" style={{ marginTop: "auto", paddingTop: "8px" }}>
                  <span className="kk-price">{fmtRp(item.unitPrice * item.qty)}</span>
                  <span style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                    <span className="kk-qty">
                      <button
                        type="button"
                        aria-label="Kurangi"
                        onClick={() => updateQty(item.key, -1)}
                      >
                        −
                      </button>
                      <b>{item.qty}</b>
                      <button
                        type="button"
                        aria-label="Tambah"
                        onClick={() => updateQty(item.key, 1)}
                      >
                        +
                      </button>
                    </span>
                    <button
                      type="button"
                      aria-label="Hapus item"
                      onClick={() => removeItem(item.key)}
                      style={{
                        border: 0,
                        background: "none",
                        color: "var(--mu)",
                        padding: "6px",
                        display: "grid",
                      }}
                    >
                      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                        <path
                          d="M5 7h14M9 7V5h6v2M7 7l1 12h8l1-12"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  </span>
                </div>
              </div>
            </div>
          );
        })
      )}

      <button
        type="button"
        onClick={closeCart}
        style={{
          width: "100%",
          marginTop: "14px",
          border: "1.5px solid var(--ac)",
          background: "transparent",
          color: "var(--ac)",
          borderRadius: "14px",
          padding: "13px",
          fontWeight: 700,
        }}
      >
        Tambah menu lain
      </button>

      <div style={{ marginTop: "22px", paddingTop: "18px", borderTop: "1px solid var(--line)" }}>
        <b>Kode promo</b>
        <div style={{ display: "flex", gap: "10px", marginTop: "8px" }}>
          <input
            type="text"
            className="kk-input"
            style={{ margin: 0 }}
            value={promoInput}
            onChange={(e) => setPromoInput(e.target.value)}
            placeholder="Masukkan kode"
            autoCapitalize="characters"
            aria-label="Kode promo"
          />
          <button
            type="button"
            onClick={() => applyPromo(promoInput)}
            style={{
              background: "var(--ac)",
              color: "var(--acx)",
              border: 0,
              borderRadius: "12px",
              padding: "0 20px",
              fontWeight: 700,
            }}
          >
            Pakai
          </button>
        </div>
        <p style={{ color: "var(--mu)", fontSize: "14px", margin: "10px 0 0" }}>
          {promoMessage}
        </p>
      </div>

      <div style={{ marginTop: "18px", paddingTop: "14px", borderTop: "1px solid var(--line)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", color: "var(--mu)", marginTop: "6px" }}>
          <span>Subtotal</span>
          <span>{fmtRp(subtotal)}</span>
        </div>
        {promoDiscount > 0 && (
          <div style={{ display: "flex", justifyContent: "space-between", color: "var(--mu)", marginTop: "6px" }}>
            <span>Diskon</span>
            <span>−{fmtRp(promoDiscount)}</span>
          </div>
        )}
        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: "18px", marginTop: "10px" }}>
          <span>Total</span>
          <span>{fmtRp(total)}</span>
        </div>
      </div>

      <button
        className="kk-cta"
        type="button"
        disabled={cart.length === 0}
        onClick={() => setCartView("checkout")}
        style={{ width: "100%", marginTop: "22px" }}
      >
        Lanjut ke checkout
      </button>
    </div>
  );
}
