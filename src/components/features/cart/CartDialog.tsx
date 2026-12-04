"use client";

import { useStore } from "@/components/features/store/StoreProvider";
import { ProductArtwork } from "@/components/ui/Icons";
import { getProductVisual } from "@/lib/catalogFallback";
import type { ApiError, ApiSchemas } from "@/types/api";
import type { CSSProperties, FormEvent } from "react";
import { useEffect, useState } from "react";

const fmtRp = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

const STEPS = [
  "Pesanan dibuat",
  "Dibayar",
  "Disiapkan",
  "Siap diambil",
] as const;

const STEP_NOTES = [
  "Menunggu pembayaran di kasir. Tunjukkan nomor pesanan ke kasir.",
  "Pembayaran diterima. Menunggu barista menyiapkan.",
  "Barista sedang menyiapkan pesananmu.",
  "Pesananmu sudah siap. Tunjukkan nomor pesanan ke barista.",
] as const;

export function CartDialog() {
  const {
    cart,
    cartCount,
    subtotal,
    promoCode,
    promoDiscount,
    promoMessage,
    total,
    orders,
    activeOrdersCount,
    cartView,
    setCartView,
    closeCart,
    updateQty,
    removeItem,
    applyPromo,
    addOrder,
    clearCartAndPromo,
  } = useStore();

  const [promoInput, setPromoInput] = useState("");
  const [orderType, setOrderType] = useState<ApiSchemas["OrderType"]>("pickup");
  const [paymentMethod, setPaymentMethod] =
    useState<ApiSchemas["PaymentMethod"]>("qris");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [tableNo, setTableNo] = useState("");
  const [when, setWhen] = useState("Secepatnya");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (promoCode) setPromoInput(promoCode);
  }, [promoCode]);

  useEffect(() => {
    if (cartView === "closed") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeCart();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [cartView, closeCart]);

  if (cartView === "closed") return null;

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    if (!customerName.trim()) {
      setFormError("Isi namamu dulu.");
      return;
    }
    if (!/^[0-9+]{8,16}$/.test(customerPhone.trim())) {
      setFormError("Nomor WhatsApp harus 8–16 digit, hanya angka atau +.");
      return;
    }
    if (orderType === "dine_in" && !tableNo.trim()) {
      setFormError("Isi nomor mejamu.");
      return;
    }

    setFormError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/v1/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          order_type: orderType,
          table_no: orderType === "dine_in" ? tableNo.trim() : undefined,
          payment_method: paymentMethod,
          promo_code: promoCode || undefined,
          items: cart.map((item) => ({
            product_id: item.productId,
            qty: item.qty,
            note: item.note || undefined,
            option_item_ids: item.optionItemIds,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const apiErr = data as ApiError;
        setFormError(
          apiErr.error?.details?.[0]?.issue ??
            apiErr.error?.message ??
            "Gagal membuat pesanan.",
        );
        return;
      }

      const created = data as ApiSchemas["OrderCreated"];
      addOrder({
        order_no: created.order_no,
        tracking_token: created.tracking_token,
        step: created.status === "pending_payment" ? 0 : 1,
        status: created.status,
        total: created.total,
        order_type: orderType,
        table_no: orderType === "dine_in" ? tableNo.trim() : undefined,
        payment_method: paymentMethod,
        when,
        items: cart.map((l) => ({
          qty: l.qty,
          product_name: l.productName,
          options: l.optionLabels,
        })),
      });
      clearCartAndPromo();
      setPromoInput("");
      setCartView("orders");
    } catch {
      setFormError("Koneksi bermasalah. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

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

            {/* View: Keranjang */}
            {cartView === "list" && (
              <div>
                <p style={{ margin: "12px 0 0", fontWeight: 700 }}>
                  Ringkasan pesanan
                </p>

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
                          <span
                            className="kk-ph"
                            style={{ "--h": visual.hue } as CSSProperties}
                          >
                            <ProductArtwork visual={visual} />
                          </span>
                        </div>
                        <div
                          style={{
                            flex: 1,
                            display: "flex",
                            flexDirection: "column",
                            minWidth: 0,
                          }}
                        >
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
                          <div
                            className="kk-row"
                            style={{ marginTop: "auto", paddingTop: "8px" }}
                          >
                            <span className="kk-price">
                              {fmtRp(item.unitPrice * item.qty)}
                            </span>
                            <span
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "4px",
                              }}
                            >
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
                                <svg
                                  viewBox="0 0 24 24"
                                  width="20"
                                  height="20"
                                  aria-hidden="true"
                                >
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

                <div
                  style={{
                    marginTop: "22px",
                    paddingTop: "18px",
                    borderTop: "1px solid var(--line)",
                  }}
                >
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

                <div
                  style={{
                    marginTop: "18px",
                    paddingTop: "14px",
                    borderTop: "1px solid var(--line)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      color: "var(--mu)",
                      marginTop: "6px",
                    }}
                  >
                    <span>Subtotal</span>
                    <span>{fmtRp(subtotal)}</span>
                  </div>
                  {promoDiscount > 0 && (
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        color: "var(--mu)",
                        marginTop: "6px",
                      }}
                    >
                      <span>Diskon</span>
                      <span>−{fmtRp(promoDiscount)}</span>
                    </div>
                  )}
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontWeight: 700,
                      fontSize: "18px",
                      marginTop: "10px",
                    }}
                  >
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
            )}

            {/* View: Checkout */}
            {cartView === "checkout" && (
              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    marginBottom: "14px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setCartView("list")}
                    aria-label="Kembali ke keranjang"
                    style={{
                      display: "grid",
                      placeItems: "center",
                      border: 0,
                      background: "none",
                      padding: "6px",
                    }}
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
                  <h2>Checkout</h2>
                </div>

                <form onSubmit={handleCheckout} noValidate>
                  <fieldset style={{ border: 0, padding: 0, margin: "20px 0 0" }}>
                    <legend style={{ fontWeight: 700, marginBottom: "10px" }}>
                      Jenis pesanan
                    </legend>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                      <label className="kk-chip">
                        <input
                          type="radio"
                          name="ot"
                          checked={orderType === "pickup"}
                          onChange={() => setOrderType("pickup")}
                        />
                        <span>Ambil sendiri</span>
                      </label>
                      <label className="kk-chip">
                        <input
                          type="radio"
                          name="ot"
                          checked={orderType === "dine_in"}
                          onChange={() => setOrderType("dine_in")}
                        />
                        <span>Makan di tempat</span>
                      </label>
                    </div>
                  </fieldset>

                  <fieldset style={{ border: 0, padding: 0, margin: "20px 0 0" }}>
                    <legend style={{ fontWeight: 700, marginBottom: "10px" }}>
                      Pembayaran
                    </legend>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                      <label className="kk-chip">
                        <input
                          type="radio"
                          name="pm"
                          checked={paymentMethod === "qris"}
                          onChange={() => setPaymentMethod("qris")}
                        />
                        <span>QRIS / e-wallet</span>
                      </label>
                      <label className="kk-chip">
                        <input
                          type="radio"
                          name="pm"
                          checked={paymentMethod === "cash"}
                          onChange={() => setPaymentMethod("cash")}
                        />
                        <span>Bayar di kasir</span>
                      </label>
                    </div>
                    <p style={{ color: "var(--mu)", fontSize: "14px", margin: "10px 0 0" }}>
                      {paymentMethod === "cash"
                        ? "Bayar di kasir sebelum barista menyiapkan pesananmu. Tunjukkan nomor pesanan."
                        : "QRIS tampil setelah pesanan dibuat (belum aktif di prototipe, dianggap lunas)."}
                    </p>
                  </fieldset>

                  <label style={{ display: "block", fontWeight: 700, marginTop: "18px" }}>
                    Nama
                    <input
                      type="text"
                      className="kk-input"
                      maxLength={80}
                      autoComplete="name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                    />
                  </label>

                  <label style={{ display: "block", fontWeight: 700, marginTop: "18px" }}>
                    Nomor WhatsApp
                    <input
                      type="tel"
                      className="kk-input"
                      inputMode="tel"
                      placeholder="08123456789"
                      autoComplete="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                    />
                  </label>

                  {orderType === "dine_in" && (
                    <label style={{ display: "block", fontWeight: 700, marginTop: "18px" }}>
                      Nomor meja
                      <input
                        type="text"
                        className="kk-input"
                        maxLength={6}
                        value={tableNo}
                        onChange={(e) => setTableNo(e.target.value)}
                      />
                    </label>
                  )}

                  <label style={{ display: "block", fontWeight: 700, marginTop: "18px" }}>
                    Waktu ambil
                    <span className="kk-sel">
                      <select
                        className="kk-input"
                        value={when}
                        onChange={(e) => setWhen(e.target.value)}
                      >
                        <option>Secepatnya</option>
                        <option>15 menit lagi</option>
                        <option>30 menit lagi</option>
                        <option>1 jam lagi</option>
                      </select>
                    </span>
                  </label>

                  {formError && (
                    <p className="kk-err" role="alert">
                      {formError}
                    </p>
                  )}

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      fontWeight: 700,
                      fontSize: "18px",
                      marginTop: "18px",
                    }}
                  >
                    <span>Total</span>
                    <span>{fmtRp(total)}</span>
                  </div>

                  <button
                    className="kk-cta"
                    type="submit"
                    disabled={submitting}
                    style={{ width: "100%", marginTop: "22px" }}
                  >
                    {submitting ? "Memproses…" : "Buat pesanan"}
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => setCartView("list")}
                  style={{
                    background: "transparent",
                    border: 0,
                    color: "var(--mu)",
                    textDecoration: "underline",
                    padding: "10px 0",
                    marginTop: "6px",
                  }}
                >
                  Kembali ke keranjang
                </button>
              </div>
            )}

            {/* View: Pesanan Saya */}
            {cartView === "orders" && (
              <div>
                {orders.length === 0 ? (
                  <p className="kk-sub">Belum ada pesanan.</p>
                ) : (
                  orders.map((order) => {
                    const isCancelled = order.status === "cancelled";
                    const isReady = !isCancelled && order.step > 2;
                    return (
                      <div key={order.order_no} className="kk-oc">
                        <div className="kk-row" style={{ margin: 0 }}>
                          <b>{order.order_no}</b>
                          <span
                            className={`kk-bd ${isCancelled ? "wait" : isReady ? "ok" : "wait"}`}
                            style={
                              isCancelled
                                ? { background: "#F8C9C4", color: "#5b1410" }
                                : undefined
                            }
                          >
                            {isCancelled
                              ? "Dibatalkan"
                              : isReady
                                ? "Siap diambil"
                                : "Belum siap"}
                          </span>
                        </div>

                        {!isCancelled && (
                          <div className="kk-stp">
                            {STEPS.map((label, k) => (
                              <div key={label} className={k <= order.step ? "on" : ""}>
                                <i>{k <= order.step ? "✓" : ""}</i>
                                {label}
                              </div>
                            ))}
                          </div>
                        )}

                        <p className="kk-sub" style={{ marginBottom: "12px", marginTop: isCancelled ? "10px" : 0 }}>
                          {isCancelled
                            ? "Pesanan ini dibatalkan oleh kasir."
                            : STEP_NOTES[order.step]}
                        </p>

                        <ul
                          style={{
                            margin: "0 0 12px",
                            paddingLeft: "18px",
                            color: "var(--mu)",
                            fontSize: "15px",
                          }}
                        >
                          {order.items.map((item, idx) => (
                            <li key={idx}>
                              {item.qty}× {item.product_name}
                              {item.options.length > 0
                                ? ` (${item.options.join(", ")})`
                                : ""}
                            </li>
                          ))}
                        </ul>

                        <div
                          className="kk-row"
                          style={{ margin: 0, flexWrap: "wrap" }}
                        >
                          <span className="kk-sub">
                            {order.order_type === "dine_in"
                              ? `Meja ${order.table_no}`
                              : "Ambil sendiri"}
                            {" · "}
                            {order.payment_method === "cash"
                              ? "Bayar di kasir"
                              : "QRIS"}
                            {" · "}
                            {order.when}
                          </span>
                          <span className="kk-price">{fmtRp(order.total)}</span>
                        </div>

                        {!isReady && !isCancelled && (
                          <p
                            style={{
                              color: "var(--mu)",
                              fontSize: "13px",
                              margin: "12px 0 0",
                            }}
                          >
                            Status diperbarui otomatis saat kasir &amp; barista memproses pesananmu.
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
