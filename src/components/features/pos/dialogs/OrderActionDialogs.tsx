"use client";

import { ModalFrame } from "@/components/features/pos/dialogs/ModalFrame";
import {
  CANCEL_REASONS,
  fmtRp,
  formatHM,
  type StaffOrderView,
} from "@/components/features/pos/types";
import { useState } from "react";

export function ConfirmCashDialog({
  order,
  onClose,
  onSubmit,
}: {
  order: StaffOrderView;
  onClose: () => void;
  onSubmit: (cashReceived: number) => Promise<void>;
}) {
  const total = order.total ?? 0;
  const [raw, setRaw] = useState("");
  const [busy, setBusy] = useState(false);

  const value = parseInt(raw.replace(/\D/g, ""), 10) || 0;
  const ok = value >= total;

  const handleConfirm = async () => {
    setBusy(true);
    try {
      await onSubmit(value);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalFrame onClose={onClose}>
      <h2>Konfirmasi pembayaran</h2>
      <small style={{ color: "var(--mu)" }}>
        {order.order_no} · {order.customer_name} · Tunai
      </small>
      <div className="kk-display" style={{ fontSize: "38px", fontWeight: 800, margin: "10px 0" }}>
        {fmtRp(total)}
      </div>
      <label style={{ display: "block", fontWeight: 700, marginTop: "10px" }}>
        Uang diterima
        <input
          className="kk-input"
          inputMode="numeric"
          placeholder="0"
          value={raw}
          onChange={(e) => setRaw(e.target.value.replace(/\D/g, ""))}
          autoFocus
        />
      </label>
      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "10px" }}>
        <button type="button" className="pos-btn out" onClick={() => setRaw(String(total))}>
          Uang pas
        </button>
        <button type="button" className="pos-btn out" onClick={() => setRaw("50000")}>
          50.000
        </button>
        <button type="button" className="pos-btn out" onClick={() => setRaw("100000")}>
          100.000
        </button>
      </div>
      <p style={{ display: "flex", justifyContent: "space-between", fontSize: "18px", margin: "14px 0 0" }}>
        <span>Kembalian</span>
        <b>{value ? (ok ? fmtRp(value - total) : `Kurang ${fmtRp(total - value)}`) : "–"}</b>
      </p>
      <button
        type="button"
        className="pos-btn warn pos-full"
        disabled={!ok || busy}
        onClick={handleConfirm}
      >
        {busy ? "Memproses…" : "Konfirmasi pembayaran"}
      </button>
    </ModalFrame>
  );
}

export function CancelOrderDialog({
  order,
  onClose,
  onSubmit,
}: {
  order: StaffOrderView;
  onClose: () => void;
  onSubmit: (
    reason: string,
    note?: string,
    supervisorPin?: string,
  ) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [customNote, setCustomNote] = useState("");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);

  const isPaid = order.status !== "pending_payment";
  const pinValid = !isPaid || /^\d{6}$/.test(pin);
  const valid = Boolean(
    reason && (reason !== "Lainnya" || customNote.trim()) && pinValid,
  );

  const handleCancel = async () => {
    setBusy(true);
    try {
      await onSubmit(
        reason === "Lainnya" ? customNote.trim() : reason,
        customNote.trim() || undefined,
        isPaid ? pin : undefined,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalFrame onClose={onClose}>
      <h2>Batalkan pesanan?</h2>
      <small style={{ color: "var(--mu)" }}>
        {order.order_no} · {order.customer_name} · {fmtRp(order.total ?? 0)}
      </small>

      <fieldset style={{ border: 0, padding: 0, margin: "14px 0 0" }}>
        <legend style={{ fontWeight: 700, padding: 0 }}>Alasan pembatalan</legend>
        {CANCEL_REASONS.map((r) => (
          <label
            key={r}
            style={{
              display: "flex",
              gap: "10px",
              alignItems: "center",
              border: reason === r ? "2px solid var(--ac)" : "1px solid var(--line)",
              borderRadius: "12px",
              padding: "10px 12px",
              background: "var(--fld)",
              cursor: "pointer",
              marginTop: "8px",
            }}
          >
            <input
              type="radio"
              name="cancel-reason"
              checked={reason === r}
              onChange={() => setReason(r)}
            />
            <span>{r}</span>
          </label>
        ))}
      </fieldset>

      {reason === "Lainnya" && (
        <label style={{ display: "block", fontWeight: 700, marginTop: "10px" }}>
          Tulis alasan
          <input
            className="kk-input"
            maxLength={80}
            value={customNote}
            onChange={(e) => setCustomNote(e.target.value)}
          />
        </label>
      )}

      {isPaid && (
        <label style={{ display: "block", fontWeight: 700, marginTop: "12px" }}>
          PIN Otorisasi Head Barista / Owner (6 digit)
          <input
            className="kk-input"
            type="password"
            inputMode="numeric"
            maxLength={6}
            placeholder="Masukkan 6 digit PIN"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
          />
        </label>
      )}

      <p style={{ margin: "12px 0 0", color: "var(--mu)", fontSize: "13px" }}>
        Pesanan yang dibatalkan tidak bisa dikembalikan.
        {isPaid
          ? order.payment?.method === "qris"
            ? " Pembayaran QRIS perlu direfund lewat dashboard pembayaran."
            : " Kembalikan uang tunai ke pembeli."
          : ""}
      </p>

      <button
        type="button"
        className="pos-btn dng pos-full"
        disabled={!valid || busy}
        onClick={handleCancel}
      >
        {busy ? "Membatalkan…" : "Ya, batalkan pesanan"}
      </button>
      <button
        type="button"
        className="pos-btn out pos-full"
        style={{ marginTop: "8px" }}
        onClick={onClose}
      >
        Kembali
      </button>
    </ModalFrame>
  );
}

export function ReceiptDialog({
  order,
  cashierName,
  onClose,
}: {
  order: StaffOrderView;
  cashierName: string;
  onClose: () => void;
}) {
  const d = new Date(order.created_at);
  const dateStr = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()} ${formatHM(order.created_at)}`;

  return (
    <ModalFrame onClose={onClose}>
      <h2 className="pos-no-print">Struk pembayaran</h2>
      <small className="pos-no-print" style={{ color: "var(--mu)" }}>
        {order.order_no}
      </small>

      <div className="pos-rc">
        <div style={{ textAlign: "center" }}>
          <b>KOPI KAMI</b>
          <br />
          Jl. Contoh No. 1, Jakarta
          <br />
          0812-0000-0000
        </div>
        <hr />
        <div className="pos-ri"><span>No</span><span>{order.order_no}</span></div>
        <div className="pos-ri"><span>Tanggal</span><span>{dateStr}</span></div>
        <div className="pos-ri"><span>Kasir</span><span>{order.payment?.confirmed_by ?? cashierName}</span></div>
        <div className="pos-ri"><span>Pembeli</span><span>{order.customer_name}</span></div>
        <div className="pos-ri">
          <span>{order.order_type === "dine_in" ? "Meja" : "Pesanan"}</span>
          <span>{order.order_type === "dine_in" ? order.table_no : "Ambil sendiri"}</span>
        </div>
        <hr />
        {order.items.map((i, idx) => (
          <div key={idx}>
            <div className="pos-ri">
              <span>{i.qty}× {i.product_name}</span>
              <span>{Math.round(i.line_total ?? 0).toLocaleString("id-ID")}</span>
            </div>
            {i.options && i.options.length > 0 && (
              <div style={{ fontSize: "12px", color: "#555", paddingLeft: "8px" }}>
                {i.options.map((o) => o.option_label).filter(Boolean).join(", ")}
              </div>
            )}
            {i.note && (
              <div style={{ fontSize: "12px", color: "#555", paddingLeft: "8px" }}>
                Catatan: {i.note}
              </div>
            )}
          </div>
        ))}
        <hr />
        <div className="pos-ri" style={{ fontWeight: 700 }}>
          <span>TOTAL</span>
          <span>{fmtRp(order.total ?? 0)}</span>
        </div>
        <div className="pos-ri">
          <span>Bayar</span>
          <span>{order.payment?.method === "cash" ? "Tunai" : "QRIS"}</span>
        </div>
        {order.payment?.cash_received !== undefined && (
          <>
            <div className="pos-ri">
              <span>Diterima</span>
              <span>{fmtRp(order.payment.cash_received)}</span>
            </div>
            <div className="pos-ri">
              <span>Kembali</span>
              <span>{fmtRp(order.payment.change_due ?? 0)}</span>
            </div>
          </>
        )}
        <hr />
        <div style={{ textAlign: "center" }}>
          Terima kasih
          <br />
          Selamat menikmati
        </div>
      </div>

      <button
        type="button"
        className="pos-btn pri pos-full pos-no-print"
        onClick={() => window.print()}
      >
        Cetak struk
      </button>
      <button
        type="button"
        className="pos-btn out pos-full pos-no-print"
        style={{ marginTop: "8px" }}
        onClick={onClose}
      >
        Tutup
      </button>
    </ModalFrame>
  );
}
