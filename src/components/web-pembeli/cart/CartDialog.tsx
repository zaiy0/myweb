"use client";

import { CartListView } from "@/components/web-pembeli/cart/CartItemList";
import { CheckoutView } from "@/components/web-pembeli/cart/CheckoutForm";
import { CustomerOrdersView } from "@/components/web-pembeli/cart/OrderHistoryList";
import { useStore } from "@/components/web-pembeli/context/CustomerStoreProvider";
import { useDialogLock } from "@/lib/useDialogLock";

export function CartDialog() {
  const { cartCount, activeOrdersCount, cartView, setCartView, closeCart } =
    useStore();

  useDialogLock(cartView !== "closed", closeCart);

  if (cartView === "closed") return null;

  return (
    <div
      className="kk-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeCart();
      }}
    >
      <div
        className="kk-panel kk-cart-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Keranjang dan pesanan"
      >
        <button
          className="kk-x"
          type="button"
          onClick={closeCart}
          aria-label="Tutup"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </button>

        <div className="kk-sc">
          <div className="kk-in">
            {cartView !== "checkout" && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  marginBottom: "14px",
                }}
              >
                <button
                  className="kk-bk"
                  type="button"
                  onClick={closeCart}
                  aria-label="Tutup"
                >
                  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
                    <path
                      d="M19 12H5M11 6l-6 6 6 6"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
                <div className="kk-ctabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={cartView === "list"}
                    onClick={() => setCartView("list")}
                  >
                    Keranjang
                    {cartCount > 0 && <b>{cartCount}</b>}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={cartView === "orders"}
                    onClick={() => setCartView("orders")}
                  >
                    Pesanan
                    {activeOrdersCount > 0 && <b>{activeOrdersCount}</b>}
                  </button>
                </div>
              </div>
            )}

            {cartView === "list" && <CartListView />}
            {cartView === "checkout" && <CheckoutView />}
            {cartView === "orders" && <CustomerOrdersView />}
          </div>
        </div>
      </div>
    </div>
  );
}
