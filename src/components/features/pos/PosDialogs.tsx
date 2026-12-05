"use client";

import {
  CANCEL_REASONS,
  fmtQty,
  fmtRp,
  formatHM,
  type StaffOrderView,
} from "@/components/features/pos/types";
import type { ApiSchemas } from "@/types/api";
import { ReactNode, useState } from "react";

function ModalFrame({
  wide = false,
  onClose,
  children,
}: {
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="pos-modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`pos-modal ${wide ? "wide" : ""}`} role="dialog" aria-modal="true">
        <button
          type="button"
          className="kk-x pos-no-print"
          onClick={onClose}
          aria-label="Tutup"
        >
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </button>
        {children}
      </div>
    </div>
  );
}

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
  onSubmit: (reason: string, note?: string) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [customNote, setCustomNote] = useState("");
  const [busy, setBusy] = useState(false);

  const isPaid = order.status !== "pending_payment";
  const valid = Boolean(reason && (reason !== "Lainnya" || customNote.trim()));

  const handleCancel = async () => {
    setBusy(true);
    try {
      await onSubmit(reason === "Lainnya" ? customNote.trim() : reason, customNote.trim() || undefined);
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
  menu: ApiSchemas["Product"] extends never ? never : ApiSchemas["MenuResponse"];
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

  const handleSubmit = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/v1/staff/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
      const data = await res.json();
      if (!res.ok) {
        setError(data.error?.message ?? "Gagal membuat pesanan.");
        return;
      }
      onCreated(data as StaffOrderView);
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
              {menu.products.map((p) => (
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
                    gap: "2px",
                    opacity: p.available ? 1 : 0.45,
                  }}
                >
                  <b style={{ fontSize: "14px" }}>{p.name}</b>
                  <small style={{ color: "var(--mu)" }}>
                    {p.available ? fmtRp(p.base_price) : "Habis"}
                  </small>
                </button>
              ))}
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
                      onClick={() =>
                        setLines((prev) => prev.filter((_, i) => i !== idx))
                      }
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
                <input
                  className="kk-input"
                  maxLength={40}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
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
              <button
                type="button"
                className="pos-chip"
                aria-pressed={pm === "cash"}
                onClick={() => setPm("cash")}
              >
                Tunai
              </button>
              <button
                type="button"
                className="pos-chip"
                aria-pressed={pm === "qris"}
                onClick={() => setPm("qris")}
              >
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
