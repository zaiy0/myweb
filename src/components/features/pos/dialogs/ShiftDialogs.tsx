"use client";

import { ModalFrame } from "@/components/features/pos/dialogs/ModalFrame";
import { fmtRp } from "@/components/features/pos/types";
import type { ApiSchemas } from "@/types/api";
import { useState } from "react";

export function OpenShiftDialog({
  onClose,
  onSubmit,
}: {
  onClose: () => void;
  onSubmit: (openingCash: number) => Promise<void>;
}) {
  const [raw, setRaw] = useState("300000");
  const [busy, setBusy] = useState(false);

  const val = parseInt(raw.replace(/\D/g, ""), 10) || 0;

  return (
    <ModalFrame onClose={onClose}>
      <h2>Buka Shift Kasir</h2>
      <small style={{ color: "var(--mu)" }}>
        Masukkan modal awal uang kembalian di laci sebelum mulai transaksi.
      </small>
      <label style={{ display: "block", fontWeight: 700, marginTop: "14px" }}>
        Modal awal di laci (Rp)
        <input
          className="kk-input"
          inputMode="numeric"
          value={raw}
          onChange={(e) => setRaw(e.target.value.replace(/\D/g, ""))}
          autoFocus
        />
      </label>
      <p style={{ margin: "8px 0 0", fontSize: "13px", color: "var(--mu)" }}>
        Tercatat: <b>{fmtRp(val)}</b>
      </p>
      <button
        type="button"
        className="pos-btn pri pos-full"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await onSubmit(val);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Membuka…" : "Mulai Shift"}
      </button>
    </ModalFrame>
  );
}

export function BlindCloseDialog({
  openedAt,
  onClose,
  onSubmit,
}: {
  openedAt: number;
  onClose: () => void;
  onSubmit: (physicalCash: number) => Promise<void>;
}) {
  const [raw, setRaw] = useState("");
  const [busy, setBusy] = useState(false);

  const val = parseInt(raw.replace(/\D/g, ""), 10) || 0;
  const openStr = new Date(openedAt).toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <ModalFrame onClose={onClose}>
      <h2>Tutup Kasir (Blind Close)</h2>
      <small style={{ color: "var(--mu)" }}>
        Shift dibuka pukul {openStr}. Hitung total uang tunai fisik di laci
        termasuk modal awal. Angka sistem disembunyikan dan hanya diaudit oleh
        Admin/Owner.
      </small>
      <label style={{ display: "block", fontWeight: 700, marginTop: "14px" }}>
        Total uang fisik di laci (Rp)
        <input
          className="kk-input"
          inputMode="numeric"
          placeholder="0"
          value={raw}
          onChange={(e) => setRaw(e.target.value.replace(/\D/g, ""))}
          autoFocus
        />
      </label>
      <button
        type="button"
        className="pos-btn warn pos-full"
        disabled={!raw.trim() || busy}
        onClick={async () => {
          setBusy(true);
          try {
            await onSubmit(val);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Menutup shift…" : "Kirim Laporan & Tutup Shift"}
      </button>
    </ModalFrame>
  );
}

export function ReportWasteDialog({
  ingredients,
  onClose,
  onSubmit,
}: {
  ingredients: ApiSchemas["Ingredient"][];
  onClose: () => void;
  onSubmit: (payload: {
    ingredient_id: string;
    qty: number;
    reason: string;
  }) => Promise<void>;
}) {
  const [ingId, setIngId] = useState(ingredients[0]?.id ?? "");
  const [qtyRaw, setQtyRaw] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const selected = ingredients.find((i) => i.id === ingId);
  const qty = parseFloat(qtyRaw.replace(",", ".")) || 0;

  return (
    <ModalFrame onClose={onClose}>
      <h2>Laporkan Barang Rusak (Waste)</h2>
      <small style={{ color: "var(--mu)" }}>
        Laporan dikirim ke Admin Inventori untuk disetujui sebelum stok
        dikurangi.
      </small>

      <label style={{ display: "block", fontWeight: 700, marginTop: "12px" }}>
        Bahan baku
        <select
          className="kk-input"
          value={ingId}
          onChange={(e) => setIngId(e.target.value)}
        >
          {ingredients.map((i) => (
            <option key={i.id} value={i.id}>
              {i.name} (sisa {i.quantity} {i.unit})
            </option>
          ))}
        </select>
      </label>

      <label style={{ display: "block", fontWeight: 700, marginTop: "12px" }}>
        Jumlah ({selected?.unit ?? ""})
        <input
          className="kk-input"
          inputMode="decimal"
          placeholder="0"
          value={qtyRaw}
          onChange={(e) => setQtyRaw(e.target.value)}
        />
      </label>

      <label style={{ display: "block", fontWeight: 700, marginTop: "12px" }}>
        Alasan (wajib)
        <input
          className="kk-input"
          maxLength={160}
          placeholder="Tumpah, basi, salah buat, ..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </label>

      <button
        type="button"
        className="pos-btn warn pos-full"
        disabled={!ingId || qty <= 0 || !reason.trim() || busy}
        onClick={async () => {
          setBusy(true);
          try {
            await onSubmit({
              ingredient_id: ingId,
              qty,
              reason: reason.trim(),
            });
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Mengirim…" : "Kirim Laporan Waste"}
      </button>
    </ModalFrame>
  );
}
