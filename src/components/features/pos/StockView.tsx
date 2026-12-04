"use client";

import type { PosRole } from "@/lib/googleAuth";
import {
  fmtQty,
  formatHM,
  type StockSnapshot,
} from "@/components/features/pos/types";
import type { ApiSchemas } from "@/types/api";
import { useState } from "react";

interface StockViewProps {
  role: PosRole;
  stock: StockSnapshot | null;
  onAdjust: (ing: ApiSchemas["Ingredient"]) => void;
  onMarkEmpty: (ing: ApiSchemas["Ingredient"]) => void;
  onAddNew: () => void;
}

const STATUS_LABEL = { ok: "Tersedia", low: "Menipis", out: "Habis" } as const;

export function StockView({
  role,
  stock,
  onAdjust,
  onMarkEmpty,
  onAddNew,
}: StockViewProps) {
  const isBarista = role === "barista";
  const [filter, setFilter] = useState<"all" | "ok" | "low" | "out">("all");

  if (!stock) {
    return <p style={{ color: "var(--mu)" }}>Memuat data stok…</p>;
  }

  const counts = { ok: 0, low: 0, out: 0 };
  for (const ing of stock.ingredients) {
    counts[ing.status] += 1;
  }

  const visible = stock.ingredients.filter(
    (ing) => filter === "all" || ing.status === filter,
  );

  return (
    <div>
      <p style={{ margin: "0 0 12px", color: "var(--mu)" }}>
        {isBarista
          ? "Kamu bisa mengatur jumlah stok yang tersedia saat ini atau menandai bahan habis."
          : "Hanya barista yang mengubah stok bahan. Kamu tetap bisa melihat ketersediaan menu."}
      </p>

      <section className="pos-sg3">
        <div className="pos-sc">
          <i style={{ background: "#2e9e5b" }} />
          <span style={{ color: "var(--mu)", fontSize: "13px" }}>Tersedia</span>
          <b className="kk-display">{counts.ok}</b>
          <small style={{ color: "var(--mu)", fontSize: "12px" }}>jenis bahan</small>
        </div>
        <div className="pos-sc">
          <i style={{ background: "#e0a02f" }} />
          <span style={{ color: "var(--mu)", fontSize: "13px" }}>Menipis</span>
          <b className="kk-display">{counts.low}</b>
          <small style={{ color: "var(--mu)", fontSize: "12px" }}>jenis bahan</small>
        </div>
        <div className="pos-sc">
          <i style={{ background: "#b3261e" }} />
          <span style={{ color: "var(--mu)", fontSize: "13px" }}>Habis</span>
          <b className="kk-display">{counts.out}</b>
          <small style={{ color: "var(--mu)", fontSize: "12px" }}>jenis bahan</small>
        </div>
      </section>

      <div className="pos-tb">
        <div className="pos-chips">
          {(["all", "ok", "low", "out"] as const).map((k) => (
            <button
              key={k}
              type="button"
              className="pos-chip"
              aria-pressed={filter === k}
              onClick={() => setFilter(k)}
            >
              {k === "all" ? "Semua" : STATUS_LABEL[k]}
            </button>
          ))}
        </div>

        {isBarista && (
          <button type="button" className="pos-btn pri" onClick={onAddNew}>
            + Bahan baru
          </button>
        )}
      </div>

      <div className="pos-stock-layout">
        <div className="pos-ig">
          {visible.map((ing) => (
            <div
              key={ing.id}
              className={`pos-ic2 ${ing.status === "out" ? "out" : ""}`}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                <b>{ing.name}</b>
                <span className={`pos-pill ${ing.status}`}>
                  {STATUS_LABEL[ing.status]}
                </span>
              </div>
              <div className="kk-display" style={{ fontSize: "22px", fontWeight: 800 }}>
                {fmtQty(ing.quantity)} {ing.unit}
              </div>
              <small style={{ color: "var(--mu)" }}>
                Batas menipis {fmtQty(ing.low_threshold ?? 0)} {ing.unit}. Dipakai:{" "}
                {ing.used_by && ing.used_by.length > 0
                  ? ing.used_by.join(", ")
                  : "belum dipakai di resep"}
                .
              </small>
              {isBarista && (
                <div className="pos-acts">
                  <button
                    type="button"
                    className="pos-btn pri"
                    onClick={() => onAdjust(ing)}
                  >
                    Atur stok
                  </button>
                  <button
                    type="button"
                    className="pos-btn out"
                    disabled={ing.status === "out"}
                    onClick={() => onMarkEmpty(ing)}
                  >
                    Tandai habis
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        <div>
          <section className="pos-p2">
            <h2>Ketersediaan menu</h2>
            {stock.menu_availability.map((item) => (
              <div
                key={item.product_id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "10px",
                  padding: "10px 0",
                  borderBottom: "1px solid var(--line)",
                  alignItems: "center",
                }}
              >
                <div>
                  <b>{item.name}</b>
                  {item.missing_ingredients && item.missing_ingredients.length > 0 && (
                    <small style={{ display: "block", color: "var(--mu)" }}>
                      Bahan habis: {item.missing_ingredients.join(", ")}
                    </small>
                  )}
                </div>
                <span className={`pos-pill ${item.available ? "ok" : "out"}`}>
                  {item.available ? "Tersedia" : "Habis"}
                </span>
              </div>
            ))}
          </section>

          <section className="pos-p2" style={{ marginTop: "14px" }}>
            <h2>Riwayat stok</h2>
            {stock.movements.length === 0 ? (
              <p style={{ color: "var(--mu)", textAlign: "center", margin: "16px 0" }}>
                Belum ada perubahan stok.
              </p>
            ) : (
              stock.movements.slice(0, 8).map((log) => (
                <div
                  key={log.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "10px",
                    padding: "10px 0",
                    borderBottom: "1px solid var(--line)",
                    alignItems: "center",
                  }}
                >
                  <div>
                    <b>{log.ingredient_name}</b>
                    <small style={{ display: "block", color: "var(--mu)" }}>
                      {log.type === "count"
                        ? `Diatur dari ${fmtQty(log.previous_qty ?? 0)} ke ${fmtQty(log.quantity)} ${log.unit}`
                        : log.type === "empty"
                          ? "Ditandai habis"
                          : `Bahan baru, stok awal ${fmtQty(log.quantity)} ${log.unit}`}
                      {" · "}
                      {log.by}
                      {log.note ? ` · ${log.note}` : ""}
                    </small>
                  </div>
                  <span style={{ color: "var(--mu)", fontSize: "13px" }}>
                    {formatHM(log.created_at)}
                  </span>
                </div>
              ))
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
