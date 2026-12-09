"use client";

import { useStore } from "@/components/web-pembeli/context/CustomerStoreProvider";
import { extractApiErrorMessage, unwrapApiData } from "@/lib/apiClient";
import { fmtRp } from "@/lib/format";
import type { ApiSchemas } from "@/types/api";
import type { FormEvent } from "react";
import { useRef, useState } from "react";

export function CheckoutView() {
  const { cart, promoCode, total, addOrder, clearCartAndPromo, setCartView } =
    useStore();

  const [orderType, setOrderType] = useState<ApiSchemas["OrderType"]>("pickup");
  const [paymentMethod, setPaymentMethod] =
    useState<ApiSchemas["PaymentMethod"]>("qris");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [tableNo, setTableNo] = useState("");
  const [when, setWhen] = useState("Secepatnya");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const idempotencyKeyRef = useRef<string | null>(null);

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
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
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = crypto.randomUUID();
    }
    try {
      const res = await fetch("/api/v1/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKeyRef.current,
        },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          order_type: orderType,
          table_no: orderType === "dine_in" ? tableNo.trim() : undefined,
          pickup_time: orderType === "pickup" ? when : null,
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

      const raw = await res.json();
      if (!res.ok) {
        setFormError(extractApiErrorMessage(raw, "Gagal membuat pesanan."));
        return;
      }

      const created = unwrapApiData<ApiSchemas["OrderCreated"]>(raw);
      idempotencyKeyRef.current = null;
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
      setCartView("orders");
    } catch {
      setFormError("Koneksi bermasalah. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px" }}>
        <button
          type="button"
          onClick={() => setCartView("list")}
          aria-label="Kembali ke keranjang"
          style={{ display: "grid", placeItems: "center", border: 0, background: "none", padding: "6px" }}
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
          <legend style={{ fontWeight: 700, marginBottom: "10px" }}>Jenis pesanan</legend>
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
          <legend style={{ fontWeight: 700, marginBottom: "10px" }}>Pembayaran</legend>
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

        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, fontSize: "18px", marginTop: "18px" }}>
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
  );
}
