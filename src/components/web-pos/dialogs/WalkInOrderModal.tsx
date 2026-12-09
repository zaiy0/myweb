"use client";

import { ModalFrame } from "@/components/web-pos/dialogs/ModalFrame";
import { fmtRp, type StaffOrderView } from "@/components/web-pos/posTypes";
import { extractApiErrorMessage, unwrapApiData } from "@/lib/apiClient";
import type { ApiSchemas } from "@/types/api";
import { useRef, useState } from "react";

interface WalkInLine {
  key: string;
  product: ApiSchemas["Product"];
  qty: number;
  optionIds: string[];
  optionLabels: string[];
  note: string;
  unitPrice: number;
}

export function WalkInOrderDialog({
  menu,
  onClose,
  onCreated,
}: {
  menu: ApiSchemas["MenuResponse"];
  onClose: () => void;
  onCreated: (order: StaffOrderView) => void;
}) {
  const [lines, setLines] = useState<WalkInLine[]>([]);
  const [picking, setPicking] = useState<ApiSchemas["Product"] | null>(null);
  const [pickedOpts, setPickedOpts] = useState<Record<string, string[]>>({});
  const [pickedNote, setPickedNote] = useState("");
  const [pickedQty, setPickedQty] = useState(1);

  const [name, setName] = useState("");
  const [tableNo, setTableNo] = useState("");
  const [pm, setPm] = useState<"cash" | "qris">("cash");
  const [cashRaw, setCashRaw] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const total = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  const cashVal = parseInt(cashRaw.replace(/\D/g, ""), 10) || 0;
  const canSubmit = lines.length > 0 && (pm === "qris" || cashVal >= total);

  const commitLine = (
    product: ApiSchemas["Product"],
    optionIds: string[],
    optionLabels: string[],
    note: string,
    qty: number,
    unitPrice: number,
  ) => {
    const key = [product.id, [...optionIds].sort().join(","), note.trim()].join("|");
    setLines((prev) => {
      const idx = prev.findIndex((l) => l.key === key);
      if (idx > -1) {
        return prev.map((l, i) =>
          i === idx ? { ...l, qty: Math.min(50, l.qty + qty) } : l,
        );
      }
      return [...prev, { key, product, qty, optionIds, optionLabels, note: note.trim(), unitPrice }];
    });
  };

  const startPickProduct = (product: ApiSchemas["Product"]) => {
    const allowed = new Set(product.option_group_ids ?? []);
    const groups = menu.option_groups.filter((g) => g.id && allowed.has(g.id));
    if (groups.length === 0) {
      commitLine(product, [], [], "", 1, product.base_price);
      return;
    }
    const init: Record<string, string[]> = {};
    for (const grp of groups) {
      if (!grp.id) continue;
      if (grp.type === "single") {
        const def = grp.items?.find((i) => i.is_default)?.id ?? grp.items?.[0]?.id;
        init[grp.id] = def ? [def] : [];
      } else {
        init[grp.id] = [];
      }
    }
    setPicking(product);
    setPickedOpts(init);
    setPickedNote("");
    setPickedQty(1);
  };

  const confirmPick = () => {
    if (!picking) return;
    const allowed = new Set(picking.option_group_ids ?? []);
    const groups = menu.option_groups.filter((g) => g.id && allowed.has(g.id));
    const ids: string[] = [];
    const labels: string[] = [];
    let delta = 0;
    for (const grp of groups) {
      const chosen = new Set(pickedOpts[grp.id ?? ""] ?? []);
      for (const item of grp.items ?? []) {
        if (item.id && chosen.has(item.id)) {
          ids.push(item.id);
          if (item.label) labels.push(item.label);
          delta += item.price_delta ?? 0;
        }
      }
    }
    commitLine(picking, ids, labels, pickedNote, pickedQty, picking.base_price + delta);
    setPicking(null);
  };

  const idempotencyKeyRef = useRef<string | null>(null);

  const handleSubmit = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = crypto.randomUUID();
    }
    try {
      const res = await fetch("/api/v1/staff/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKeyRef.current,
        },
        body: JSON.stringify({
          customer_name: name.trim() || "Pelanggan",
          order_type: tableNo.trim() ? "dine_in" : "pickup",
          table_no: tableNo.trim() || undefined,
          items: lines.map((l) => ({
            product_id: l.product.id,
            qty: l.qty,
            note: l.note || undefined,
            option_item_ids: l.optionIds,
          })),
          payment: {
            method: pm,
            ...(pm === "cash" ? { cash_received: cashVal } : {}),
          },
        }),
      });
      const raw = await res.json();
      if (!res.ok) {
        setError(extractApiErrorMessage(raw, "Gagal membuat pesanan."));
        return;
      }
      idempotencyKeyRef.current = null;
      onCreated(unwrapApiData<StaffOrderView>(raw));
    } catch {
      setError("Koneksi bermasalah.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalFrame wide onClose={onClose}>
      <h2>Pesan di kasir</h2>
      <small style={{ color: "var(--mu)" }}>
        Dibayar langsung di kasir, lalu masuk ke Waiting list barista.
      </small>

      {picking ? (
        <div style={{ marginTop: "14px" }}>
          <h3 style={{ margin: "0 0 4px" }}>{picking.name}</h3>
          <small style={{ color: "var(--mu)" }}>{fmtRp(picking.base_price)}</small>

          {menu.option_groups
            .filter((g) => g.id && (picking.option_group_ids ?? []).includes(g.id))
            .map((grp) => (
              <fieldset key={grp.id} style={{ border: 0, padding: 0, margin: "12px 0 0" }}>
                <legend style={{ fontWeight: 700, marginBottom: "6px" }}>{grp.name}</legend>
                <div className="pos-chips">
                  {(grp.items ?? []).map((item) => {
                    const id = item.id ?? "";
                    const active = (pickedOpts[grp.id ?? ""] ?? []).includes(id);
                    return (
                      <button
                        key={id}
                        type="button"
                        className="pos-chip"
                        aria-pressed={active}
                        onClick={() => {
                          const gid = grp.id ?? "";
                          setPickedOpts((prev) => {
                            if (grp.type === "single") return { ...prev, [gid]: [id] };
                            const cur = prev[gid] ?? [];
                            return {
                              ...prev,
                              [gid]: cur.includes(id)
                                ? cur.filter((x) => x !== id)
                                : [...cur, id],
                            };
                          });
                        }}
                      >
                        {item.label}
                        {item.price_delta ? ` +${item.price_delta.toLocaleString("id-ID")}` : ""}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}

          <label style={{ display: "block", fontWeight: 700, marginTop: "12px" }}>
            Catatan (opsional)
            <input
              className="kk-input"
              maxLength={80}
              placeholder="Contoh: es dikit"
              value={pickedNote}
              onChange={(e) => setPickedNote(e.target.value)}
            />
          </label>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "14px" }}>
            <b>Jumlah</b>
            <span className="kk-qty">
              <button type="button" onClick={() => setPickedQty((q) => Math.max(1, q - 1))}>−</button>
              <b>{pickedQty}</b>
              <button type="button" onClick={() => setPickedQty((q) => Math.min(50, q + 1))}>+</button>
            </span>
          </div>

          <div style={{ display: "flex", gap: "8px", marginTop: "16px" }}>
            <button type="button" className="pos-btn out" onClick={() => setPicking(null)}>
              Batal
            </button>
            <button type="button" className="pos-btn warn" style={{ flex: 1 }} onClick={confirmPick}>
              Tambah ke pesanan
            </button>
          </div>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
            gap: "20px",
            marginTop: "12px",
          }}
        >
          <div>
            <h3 style={{ margin: "0 0 8px", fontSize: "16px" }}>Menu</h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(135px, 1fr))", gap: "8px" }}>
              {menu.products.map((p) => {
                const isBestSeller = Boolean(
                  (p as ApiSchemas["Product"] & { is_best_seller?: boolean })
                    .is_best_seller,
                );
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!p.available}
                    onClick={() => startPickProduct(p)}
                    style={{
                      border: "1px solid var(--line)",
                      background: "var(--fld)",
                      borderRadius: "12px",
                      padding: "10px",
                      textAlign: "left",
                      display: "grid",
                      gap: "4px",
                      opacity: p.available ? 1 : 0.45,
                    }}
                  >
                    <b style={{ fontSize: "14px" }}>{p.name}</b>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                      <small style={{ color: "var(--mu)" }}>
                        {p.available ? fmtRp(p.base_price) : "Sold Out"}
                      </small>
                      {isBestSeller && p.available && (
                        <span
                          className="pos-pill"
                          style={{ background: "#f6d98b", color: "#4d3500", fontSize: "11px" }}
                        >
                          Best Seller
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <h3 style={{ margin: "0 0 8px", fontSize: "16px" }}>Pesanan</h3>
            {lines.length === 0 ? (
              <p style={{ color: "var(--mu)" }}>Ketuk menu di sebelah kiri.</p>
            ) : (
              lines.map((l, idx) => (
                <div
                  key={l.key}
                  style={{
                    padding: "8px 0",
                    borderBottom: "1px solid var(--line)",
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "8px",
                    alignItems: "center",
                  }}
                >
                  <div>
                    <b>{l.qty}× {l.product.name}</b>
                    {l.optionLabels.length > 0 && (
                      <small style={{ display: "block", color: "var(--mu)" }}>
                        {l.optionLabels.join(", ")}
                      </small>
                    )}
                    {l.note && (
                      <small style={{ display: "block", color: "var(--mu)" }}>
                        Catatan: {l.note}
                      </small>
                    )}
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                    <span>{fmtRp(l.unitPrice * l.qty)}</span>
                    <button
                      type="button"
                      className="pos-btn out"
                      style={{ padding: "4px 8px" }}
                      onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                    >
                      ×
                    </button>
                  </div>
                </div>
              ))
            )}

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginTop: "12px" }}>
              <label style={{ fontWeight: 700, fontSize: "14px" }}>
                Nama (opsional)
                <input className="kk-input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
              </label>
              <label style={{ fontWeight: 700, fontSize: "14px" }}>
                Nomor meja
                <input
                  className="kk-input"
                  maxLength={6}
                  placeholder="Kosong = ambil"
                  value={tableNo}
                  onChange={(e) => setTableNo(e.target.value)}
                />
              </label>
            </div>

            <div className="pos-chips" style={{ marginTop: "12px" }}>
              <button type="button" className="pos-chip" aria-pressed={pm === "cash"} onClick={() => setPm("cash")}>
                Tunai
              </button>
              <button type="button" className="pos-chip" aria-pressed={pm === "qris"} onClick={() => setPm("qris")}>
                QRIS
              </button>
            </div>

            {pm === "cash" && (
              <>
                <label style={{ display: "block", fontWeight: 700, marginTop: "10px" }}>
                  Uang diterima
                  <input
                    className="kk-input"
                    inputMode="numeric"
                    value={cashRaw}
                    onChange={(e) => setCashRaw(e.target.value.replace(/\D/g, ""))}
                  />
                </label>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "8px" }}>
                  <button type="button" className="pos-btn out" onClick={() => setCashRaw(String(total))}>
                    Uang pas
                  </button>
                  <button type="button" className="pos-btn out" onClick={() => setCashRaw("50000")}>
                    50.000
                  </button>
                  <button type="button" className="pos-btn out" onClick={() => setCashRaw("100000")}>
                    100.000
                  </button>
                </div>
                <p style={{ display: "flex", justifyContent: "space-between", fontSize: "16px", margin: "10px 0 0" }}>
                  <span>Kembalian</span>
                  <b>
                    {cashVal
                      ? cashVal >= total
                        ? fmtRp(cashVal - total)
                        : `Kurang ${fmtRp(total - cashVal)}`
                      : "–"}
                  </b>
                </p>
              </>
            )}

            {error && <p style={{ color: "var(--late)", fontSize: "14px" }}>{error}</p>}

            <button
              type="button"
              className="pos-btn warn pos-full"
              disabled={!canSubmit || busy}
              onClick={handleSubmit}
            >
              {busy ? "Memproses…" : `Bayar dan buat pesanan · ${fmtRp(total)}`}
            </button>
          </div>
        </div>
      )}
    </ModalFrame>
  );
}
