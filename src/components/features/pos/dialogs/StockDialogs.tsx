"use client";

import { ModalFrame } from "@/components/features/pos/dialogs/ModalFrame";
import { fmtQty } from "@/components/features/pos/types";
import type { ApiSchemas } from "@/types/api";
import { useState } from "react";

export function AdjustStockDialog({
  ingredient,
  onClose,
  onSave,
}: {
  ingredient: ApiSchemas["Ingredient"];
  onClose: () => void;
  onSave: (quantity: number, note: string) => Promise<void>;
}) {
  const [qty, setQty] = useState(String(ingredient.quantity));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const parsed = parseFloat(qty.replace(",", "."));
  const valid = !Number.isNaN(parsed) && parsed >= 0 && parsed !== ingredient.quantity;

  return (
    <ModalFrame onClose={onClose}>
      <h2>Atur stok</h2>
      <small style={{ color: "var(--mu)" }}>
        {ingredient.name} · tercatat {fmtQty(ingredient.quantity)} {ingredient.unit}
      </small>
      <label style={{ display: "block", fontWeight: 700, marginTop: "12px" }}>
        Jumlah tersedia saat ini ({ingredient.unit})
        <input
          className="kk-input"
          inputMode="decimal"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          autoFocus
        />
      </label>
      <label style={{ display: "block", fontWeight: 700, marginTop: "12px" }}>
        Catatan (opsional)
        <input
          className="kk-input"
          maxLength={60}
          placeholder="Contoh: hasil hitung pagi"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <button
        type="button"
        className="pos-btn pri pos-full"
        disabled={!valid || busy}
        onClick={async () => {
          setBusy(true);
          try {
            await onSave(parsed, note.trim());
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Menyimpan…" : "Simpan stok"}
      </button>
    </ModalFrame>
  );
}

export function NewIngredientDialog({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (data: {
    name: string;
    unit: "g" | "ml" | "pcs" | "kg" | "buah";
    quantity: number;
    low_threshold?: number;
  }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [unit, setUnit] = useState<"g" | "ml" | "pcs" | "kg" | "buah">("g");
  const [qty, setQty] = useState("");
  const [low, setLow] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    const qVal = parseFloat(qty.replace(",", "."));
    const lVal = low.trim() ? parseFloat(low.replace(",", ".")) : undefined;
    if (!name.trim()) {
      setError("Isi nama bahan.");
      return;
    }
    if (Number.isNaN(qVal) || qVal < 0) {
      setError("Isi stok saat ini (0 atau lebih).");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await onSave({
        name: name.trim(),
        unit,
        quantity: qVal,
        low_threshold: lVal !== undefined && !Number.isNaN(lVal) ? lVal : undefined,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menambah bahan.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalFrame onClose={onClose}>
      <h2>Tambah bahan baru</h2>
      <small style={{ color: "var(--mu)" }}>Bahan akan masuk ke daftar stok.</small>

      <label style={{ display: "block", fontWeight: 700, marginTop: "12px" }}>
        Nama bahan
        <input
          className="kk-input"
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
      </label>

      <div className="pos-chips" style={{ marginTop: "12px" }}>
        {(["g", "ml", "pcs", "kg", "buah"] as const).map((u) => (
          <button
            key={u}
            type="button"
            className="pos-chip"
            aria-pressed={unit === u}
            onClick={() => setUnit(u)}
          >
            {u}
          </button>
        ))}
      </div>

      <label style={{ display: "block", fontWeight: 700, marginTop: "12px" }}>
        Stok tersedia saat ini
        <input
          className="kk-input"
          inputMode="decimal"
          placeholder="0"
          value={qty}
          onChange={(e) => setQty(e.target.value)}
        />
      </label>

      <label style={{ display: "block", fontWeight: 700, marginTop: "12px" }}>
        Batas menipis (opsional)
        <input
          className="kk-input"
          inputMode="decimal"
          placeholder="Kosong = 20% dari stok awal"
          value={low}
          onChange={(e) => setLow(e.target.value)}
        />
      </label>

      {error && <p style={{ color: "var(--late)", fontSize: "14px" }}>{error}</p>}

      <button
        type="button"
        className="pos-btn pri pos-full"
        disabled={busy}
        onClick={handleSave}
      >
        {busy ? "Menyimpan…" : "Simpan bahan"}
      </button>
    </ModalFrame>
  );
}
