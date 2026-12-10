"use client";

import { AdminModal } from "@/components/web-admin/AdminModalDialog";
import {
  fmtDateTime,
  fmtDec,
  fmtRp,
  parseDecimal,
} from "@/components/web-admin/adminFormatters";
import { unwrapApiData } from "@/lib/apiClient";
import type { AdminIngredientRecord, AdminWasteRecord } from "@/types/api";
import { useState } from "react";

type WasteWithIng = AdminWasteRecord & { ingredient_name: string; unit: string };

export function WasteManager({
  initialIngredients,
  initialWaste,
}: {
  initialIngredients: AdminIngredientRecord[];
  initialWaste: WasteWithIng[];
}) {
  const [ingredients, setIngredients] = useState(initialIngredients);
  const [waste, setWaste] = useState(initialWaste);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedIng, setSelectedIng] = useState(initialIngredients[0]?.id ?? "");
  const [qtyRaw, setQtyRaw] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  const showToast = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 3400);
  };

  const reload = async () => {
    const res = await fetch("/api/admin/ingredients", { cache: "no-store" });
    if (res.ok) {
      const data = unwrapApiData<{
        ingredients: AdminIngredientRecord[];
        waste: WasteWithIng[];
      }>(await res.json());
      setIngredients(data.ingredients);
      setWaste(data.waste);
    }
  };

  const ingById = new Map(ingredients.map((i) => [i.id, i]));
  const pendingCount = waste.filter((w) => w.status === "pending").length;
  const totalCost = waste
    .filter((w) => w.status !== "rejected")
    .reduce((acc, w) => {
      const ing = ingById.get(w.ingredient_id);
      return acc + Math.round(w.qty * (ing?.cost_per_unit ?? 0));
    }, 0);

  const handleRecordWaste = async () => {
    const qty = parseDecimal(qtyRaw);
    if (!selectedIng || qty <= 0 || !reason.trim()) {
      showToast("Lengkapi bahan, jumlah (> 0), dan alasan waste.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/ingredients/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ingredient_id: selectedIng,
          type: "waste",
          qty,
          reason: reason.trim(),
        }),
      });
      const raw = await res.json();
      if (!res.ok) {
        showToast(raw.error?.message ?? "Gagal mencatat waste.");
        return;
      }
      setModalOpen(false);
      setQtyRaw("");
      setReason("");
      showToast("Waste dicatat dan stok otomatis dikurangi.");
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const handleReview = async (id: string, status: "approved" | "rejected") => {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/admin/ingredients/adjust/${encodeURIComponent(id)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        },
      );
      const raw = await res.json();
      if (!res.ok) {
        showToast(raw.error?.message ?? "Gagal memproses laporan waste.");
        return;
      }
      showToast(
        status === "approved"
          ? "Waste disetujui & stok dikurangi."
          : "Laporan waste ditolak.",
      );
      await reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="adm-kpis">
        <div className="adm-kpi">
          <i style={{ background: pendingCount ? "var(--or)" : "#2e9e5b" }} />
          <span>Menunggu persetujuan</span>
          <b>{pendingCount} laporan</b>
          <small>kiriman dari layar POS / Barista</small>
        </div>
        <div className="adm-kpi">
          <i style={{ background: "#e0a02f" }} />
          <span>Estimasi biaya waste</span>
          <b>{fmtRp(totalCost)}</b>
          <small>total bahan rusak/tumpah (tidak termasuk ditolak)</small>
        </div>
        <div className="adm-kpi">
          <i style={{ background: "var(--ac)" }} />
          <span>Total catatan</span>
          <b>{waste.length}</b>
          <small>riwayat laporan waste</small>
        </div>
      </div>

      <div className="adm-tb">
        <small>
          Setujui atau tolak laporan waste dari staf, atau catat bahan rusak
          secara langsung.
        </small>
        <div className="adm-acts">
          <button
            type="button"
            className="adm-btn warn"
            onClick={() => setModalOpen(true)}
          >
            Catat waste
          </button>
        </div>
      </div>

      <section className="adm-p2">
        <h2>Riwayat &amp; Persetujuan Waste</h2>
        {waste.length === 0 ? (
          <p className="adm-empty">Belum ada laporan waste.</p>
        ) : (
          <div className="adm-tw">
            <table>
              <thead>
                <tr>
                  <th>Waktu</th>
                  <th>Bahan</th>
                  <th className="r">Jumlah</th>
                  <th className="r">Estimasi Biaya</th>
                  <th>Alasan</th>
                  <th>Pelapor</th>
                  <th>Status</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {waste.map((w) => {
                  const ing = ingById.get(w.ingredient_id);
                  const estCost = Math.round(w.qty * (ing?.cost_per_unit ?? 0));
                  return (
                    <tr key={w.id}>
                      <td>{fmtDateTime(w.ts)}</td>
                      <td>
                        <b>{w.ingredient_name}</b>
                      </td>
                      <td className="r">
                        {fmtDec(w.qty)} {w.unit}
                      </td>
                      <td className="r">{fmtRp(estCost)}</td>
                      <td>{w.reason}</td>
                      <td>{w.reported_by}</td>
                      <td>
                        <span
                          className={`adm-pill ${
                            w.status === "approved"
                              ? "ok"
                              : w.status === "rejected"
                                ? "out"
                                : "wait"
                          }`}
                        >
                          {w.status === "approved"
                            ? "Disetujui"
                            : w.status === "rejected"
                              ? "Ditolak"
                              : "Menunggu"}
                        </span>
                      </td>
                      <td>
                        {w.status === "pending" ? (
                          <div className="adm-acts">
                            <button
                              type="button"
                              className="adm-btn pri sm"
                              disabled={busy}
                              onClick={() => handleReview(w.id, "approved")}
                            >
                              Setujui
                            </button>
                            <button
                              type="button"
                              className="adm-btn dng sm"
                              disabled={busy}
                              onClick={() => handleReview(w.id, "rejected")}
                            >
                              Tolak
                            </button>
                          </div>
                        ) : (
                          <small>Selesai</small>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {modalOpen && (
        <AdminModal onClose={() => setModalOpen(false)}>
          <h2>Catat Bahan Rusak (Waste)</h2>
          <div className="adm-fg">
            <label className="adm-f">
              Bahan baku
              <select
                className="adm-fi"
                value={selectedIng}
                onChange={(e) => setSelectedIng(e.target.value)}
              >
                {ingredients.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} (sisa {fmtDec(i.current_stock)} {i.unit})
                  </option>
                ))}
              </select>
            </label>
            <label className="adm-f">
              Jumlah terbuang
              <input
                className="adm-fi"
                inputMode="decimal"
                placeholder="Contoh: 100"
                value={qtyRaw}
                onChange={(e) => setQtyRaw(e.target.value)}
              />
            </label>
            <label className="adm-f" style={{ gridColumn: "1 / -1" }}>
              Alasan
              <input
                className="adm-fi"
                placeholder="Contoh: Susu basi / tumpah"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
          </div>
          <button
            type="button"
            className="adm-btn pri adm-full"
            disabled={busy}
            onClick={handleRecordWaste}
          >
            {busy ? "Menyimpan…" : "Simpan & Kurangi Stok"}
          </button>
        </AdminModal>
      )}

      {toast && (
        <div className="adm-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
