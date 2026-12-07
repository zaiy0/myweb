"use client";

import type { PosRole } from "@/lib/googleAuth";
import {
  fmtRp,
  formatElapsed,
  formatHM,
  type StaffOrderView,
} from "@/components/features/pos/types";
import { useEffect, useMemo, useState } from "react";

interface OrdersBoardProps {
  role: PosRole;
  orders: StaffOrderView[];
  onConfirmCash: (order: StaffOrderView) => void;
  onCancel: (order: StaffOrderView) => void;
  onStart: (order: StaffOrderView) => void;
  onComplete: (order: StaffOrderView) => void;
  onPrintReceipt: (order: StaffOrderView) => void;
  onOpenWalkIn: () => void;
}

const COLUMNS = [
  { key: "pending_payment", title: "Pesanan baru", sub: "Belum dibayar", color: "#e0a02f", owner: "kasir" as PosRole },
  { key: "paid", title: "Waiting list", sub: "Sudah dibayar, antre dibuat", color: "#2e9e5b", owner: "barista" as PosRole },
  { key: "preparing", title: "Diproses", sub: "Sedang dibuat", color: "#3b7fc4", owner: "barista" as PosRole },
  { key: "completed", title: "Selesai", sub: "Sudah selesai", color: "#6b7a70", owner: "" as const },
] as const;

const ROLE_INFO: Record<PosRole, string> = {
  kasir:
    "Tugasmu: terima pembayaran, buat pesanan di kasir, batalkan pesanan (dengan alasan), dan cetak struk.",
  barista:
    "Tugasmu: membuat pesanan yang sudah dibayar (mulai proses, selesai), serta mengatur stok bahan. Urusan pembayaran dan uang ditangani kasir.",
};

const WAITING_TURN: Record<string, { role: PosRole; action: string }> = {
  pending_payment: { role: "kasir", action: "konfirmasi pembayaran" },
  paid: { role: "barista", action: "mulai dibuat" },
  preparing: { role: "barista", action: "selesai dibuat" },
};

export function OrdersBoard({
  role,
  orders,
  onConfirmCash,
  onCancel,
  onStart,
  onComplete,
  onPrintReceipt,
  onOpenWalkIn,
}: OrdersBoardProps) {
  const isKasir = role === "kasir";
  const [payFilter, setPayFilter] = useState<"all" | "unpaid" | "paid">("all");
  const [search, setSearch] = useState("");
  const [, setTick] = useState(0);

  // Perbarui tampilan durasi pesanan & indikator terlambat tiap 30 detik
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(timer);
  }, []);

  const liveOrders = useMemo(
    () => orders.filter((o) => o.status !== "cancelled"),
    [orders],
  );
  const cancelledOrders = useMemo(
    () => orders.filter((o) => o.status === "cancelled"),
    [orders],
  );

  const unpaidCount = liveOrders.filter((o) => o.status === "pending_payment").length;
  const todoCount = liveOrders.filter((o) => WAITING_TURN[o.status]?.role === role).length;

  const q = search.trim().toLowerCase();
  const filtered = useMemo(
    () =>
      liveOrders.filter((o) => {
        if (payFilter === "unpaid" && o.status !== "pending_payment") return false;
        if (payFilter === "paid" && o.status === "pending_payment") return false;
        if (q && !`${o.order_no} ${o.customer_name ?? ""}`.toLowerCase().includes(q)) {
          return false;
        }
        return true;
      }),
    [liveOrders, payFilter, q],
  );

  const topMenus = useMemo(() => {
    const counts = new Map<string, number>();
    for (const o of liveOrders) {
      for (const item of o.items) {
        const name = item.product_name ?? "Menu";
        counts.set(name, (counts.get(name) ?? 0) + (item.qty ?? 1));
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  }, [liveOrders]);

  const maxSold = topMenus[0]?.[1] ?? 1;

  const revenueStats = useMemo(() => {
    const paid = liveOrders.filter((o) => o.status !== "pending_payment");
    const total = paid.reduce((s, o) => s + (o.total ?? 0), 0);
    const cash = paid
      .filter((o) => o.payment?.method === "cash")
      .reduce((s, o) => s + (o.total ?? 0), 0);
    const qris = paid
      .filter((o) => o.payment?.method === "qris")
      .reduce((s, o) => s + (o.total ?? 0), 0);
    const unpaid = liveOrders
      .filter((o) => o.status === "pending_payment")
      .reduce((s, o) => s + (o.total ?? 0), 0);
    return { total, cash, qris, unpaid };
  }, [liveOrders]);

  const visibleColumns = COLUMNS.filter((c) => isKasir || c.key !== "pending_payment");

  return (
    <div>
      {/* Role Banner */}
      <div className="pos-role">
        <span className={`pos-rp ${role}`}>
          {isKasir ? "Kasir" : "Barista"}
        </span>
        <span>{ROLE_INFO[role]}</span>
        <b style={{ marginLeft: "auto" }}>
          {todoCount
            ? `${todoCount} pesanan menunggu tindakanmu`
            : "Tidak ada tugas menunggu"}
        </b>
      </div>

      {/* Toolbar */}
      <div className="pos-tb">
        <div className="pos-chips">
          {isKasir && (
            <>
              <button
                type="button"
                className="pos-chip"
                aria-pressed={payFilter === "all"}
                onClick={() => setPayFilter("all")}
              >
                Semua <em style={{ fontStyle: "normal", opacity: 0.8 }}>{liveOrders.length}</em>
              </button>
              <button
                type="button"
                className="pos-chip"
                aria-pressed={payFilter === "unpaid"}
                onClick={() => setPayFilter("unpaid")}
              >
                Belum dibayar <em style={{ fontStyle: "normal", opacity: 0.8 }}>{unpaidCount}</em>
              </button>
              <button
                type="button"
                className="pos-chip"
                aria-pressed={payFilter === "paid"}
                onClick={() => setPayFilter("paid")}
              >
                Sudah dibayar <em style={{ fontStyle: "normal", opacity: 0.8 }}>{liveOrders.length - unpaidCount}</em>
              </button>
            </>
          )}
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <input
            type="search"
            className="kk-input"
            style={{ margin: 0, width: "min(260px, 100%)" }}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor atau nama"
            aria-label="Cari pesanan"
          />
          {isKasir && (
            <button
              type="button"
              className="pos-btn warn"
              onClick={onOpenWalkIn}
            >
              Pesan di Kasir
            </button>
          )}
        </div>
      </div>

      {/* Kanban Board */}
      <div className="pos-board">
        {visibleColumns.map((col) => {
          const list = filtered
            .filter((o) =>
              col.key === "completed"
                ? o.status === "completed" || o.status === "ready"
                : o.status === col.key,
            )
            .sort((a, b) =>
              col.key === "completed"
                ? b.created_at.localeCompare(a.created_at)
                : a.created_at.localeCompare(b.created_at),
            );

          const isMine = col.owner === role;
          const subtitle =
            !isKasir && col.key === "paid" ? "Pesanan baru, siap dibuat" : col.sub;

          return (
            <section
              key={col.key}
              className={`pos-col ${isMine ? "mine" : ""}`}
              aria-label={col.title}
            >
              <div className="pos-ch">
                <i style={{ background: col.color }} />
                <div style={{ flex: 1, lineHeight: 1.2 }}>
                  <b>{col.title}</b>{" "}
                  {col.owner && (
                    <span className={`pos-rt ${col.owner}`}>
                      {col.owner === "kasir" ? "Kasir" : "Barista"}
                    </span>
                  )}
                  <br />
                  <small style={{ color: "var(--mu)", fontSize: "12px" }}>
                    {subtitle}
                  </small>
                </div>
                <span className="pos-cnt">{list.length}</span>
              </div>

              {list.length === 0 ? (
                <p style={{ color: "var(--mu)", textAlign: "center", margin: "20px 0" }}>
                  Tidak ada pesanan
                </p>
              ) : (
                list.slice(0, col.key === "completed" ? 8 : 99).map((order) => {
                  const turn = WAITING_TURN[order.status];
                  const cardMine = turn?.role === role;
                  const isPaid = order.status !== "pending_payment";
                  const elapsed = formatElapsed(
                    order.created_at,
                    order.status === "completed" ? order.updated_at : undefined,
                  );
                  const missing = order.missing_ingredients ?? [];

                  return (
                    <article
                      key={order.order_no}
                      className={`pos-oc ${cardMine ? "mine" : ""}`}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", gap: "8px" }}>
                        <b style={{ fontSize: "14px" }}>{order.order_no}</b>
                        <span
                          style={{
                            fontSize: "13px",
                            color: elapsed.isLate ? "var(--late)" : "var(--mu)",
                            fontWeight: elapsed.isLate ? 700 : 400,
                          }}
                        >
                          {elapsed.text}
                        </span>
                      </div>

                      <div style={{ display: "flex", gap: "8px", alignItems: "baseline", flexWrap: "wrap" }}>
                        <b>{order.customer_name || "Pelanggan"}</b>
                        <span style={{ color: "var(--mu)", fontSize: "14px" }}>
                          {order.order_type === "dine_in"
                            ? `Meja ${order.table_no}`
                            : order.pickup_time
                              ? `Ambil · ${order.pickup_time}`
                              : "Ambil sendiri"}
                        </span>
                        {order.source === "pos" && (
                          <span className="pos-pill n">Di kasir</span>
                        )}
                      </div>

                      <ul>
                        {order.items.map((item, idx) => (
                          <li key={idx}>
                            <b>{item.qty}×</b> {item.product_name}
                            {item.options && item.options.length > 0 && (
                              <small style={{ display: "block", color: "var(--mu)" }}>
                                {item.options.map((o) => o.option_label).filter(Boolean).join(", ")}
                              </small>
                            )}
                            {item.note && <em>Catatan: {item.note}</em>}
                          </li>
                        ))}
                      </ul>

                      {isKasir && order.total !== undefined && (
                        <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                          <span className={`pos-pill ${isPaid ? "ok" : "wait"}`}>
                            {isPaid ? "Sudah dibayar" : "Belum dibayar"}
                          </span>
                          <span className="pos-pill n">
                            {order.payment?.method === "cash" ? "Tunai" : "QRIS"}
                          </span>
                          <span style={{ marginLeft: "auto", fontWeight: 700 }}>
                            {fmtRp(order.total)}
                          </span>
                        </div>
                      )}

                      {missing.length > 0 && (
                        <p style={{ margin: 0, color: "var(--late)", fontSize: "13px", fontWeight: 700 }}>
                          Bahan habis: {missing.join(", ")}
                        </p>
                      )}

                      {order.prepared_by && (
                        <p style={{ margin: 0, color: "var(--mu)", fontSize: "13px" }}>
                          Dibuat oleh {order.prepared_by}
                        </p>
                      )}

                      {isKasir && order.payment?.confirmed_by && (
                        <p style={{ margin: 0, color: "var(--mu)", fontSize: "13px" }}>
                          Dikonfirmasi {order.payment.confirmed_by}
                        </p>
                      )}

                      {turn && !cardMine && (
                        <p style={{ margin: 0, color: "var(--mu)", fontSize: "13px" }}>
                          Menunggu {turn.role === "kasir" ? "Kasir" : "Barista"}: {turn.action}
                        </p>
                      )}

                      <div className="pos-acts">
                        {order.status === "pending_payment" && isKasir && (
                          <>
                            <button
                              type="button"
                              className="pos-btn warn"
                              onClick={() => onConfirmCash(order)}
                            >
                              Konfirmasi bayar
                            </button>
                            <button
                              type="button"
                              className="pos-btn out"
                              onClick={() => onCancel(order)}
                            >
                              Batalkan
                            </button>
                          </>
                        )}
                        {order.status === "paid" && !isKasir && (
                          <button
                            type="button"
                            className="pos-btn pri"
                            disabled={missing.length > 0}
                            onClick={() => onStart(order)}
                          >
                            Mulai proses
                          </button>
                        )}
                        {order.status === "paid" && isKasir && (
                          <button
                            type="button"
                            className="pos-btn out"
                            onClick={() => onCancel(order)}
                          >
                            Batalkan
                          </button>
                        )}
                        {order.status === "preparing" && !isKasir && (
                          <button
                            type="button"
                            className="pos-btn pri"
                            onClick={() => onComplete(order)}
                          >
                            Selesai
                          </button>
                        )}
                        {isKasir && isPaid && (
                          <button
                            type="button"
                            className="pos-btn out"
                            onClick={() => onPrintReceipt(order)}
                          >
                            Cetak struk
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </section>
          );
        })}
      </div>

      {/* Cancelled Orders (Kasir only) */}
      {isKasir && cancelledOrders.length > 0 && (
        <section className="pos-p2" style={{ marginTop: "18px" }}>
          <h2>Pesanan dibatalkan</h2>
          {cancelledOrders.map((order) => (
            <div
              key={order.order_no}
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
                <b>
                  {order.order_no} · {order.customer_name}
                </b>
                <small style={{ display: "block", color: "var(--mu)" }}>
                  Alasan: {order.cancel?.reason ?? "-"} · oleh {order.cancel?.by ?? "-"}
                  {order.cancel?.at ? ` · ${formatHM(order.cancel.at)}` : ""}
                </small>
              </div>
              <span className={`pos-pill ${order.cancel?.refund_required ? "wait" : "n"}`}>
                {order.cancel?.refund_required ? "Perlu refund" : "Belum dibayar"}
              </span>
            </div>
          ))}
        </section>
      )}

      {/* Analytics Row */}
      <div className={`pos-end ${isKasir ? "" : "barista"}`}>
        <section className="pos-p2">
          <h2>Menu terlaris hari ini</h2>
          {topMenus.length === 0 ? (
            <p style={{ color: "var(--mu)" }}>Belum ada penjualan.</p>
          ) : (
            topMenus.map(([name, qty], idx) => (
              <div key={name} className="pos-pr">
                <span className="kk-display" style={{ fontSize: "18px", fontWeight: 800, color: "var(--ac)" }}>
                  {idx + 1}
                </span>
                <b>{name}</b>
                <span>{qty} terjual</span>
                <div className="pos-bar-track">
                  <i style={{ width: `${Math.round((qty / maxSold) * 100)}%` }} />
                </div>
              </div>
            ))
          )}
        </section>

        <section className="pos-p2">
          <h2>Total pesanan</h2>
          <p className="kk-display" style={{ fontSize: "34px", fontWeight: 800, margin: "0 0 10px" }}>
            {liveOrders.length}
          </p>
          <div className="pos-kr">
            <span>Selesai</span>
            <span>{liveOrders.filter((o) => o.status === "completed" || o.status === "ready").length}</span>
          </div>
          <div className="pos-kr">
            <span>Sedang berjalan</span>
            <span>{liveOrders.filter((o) => WAITING_TURN[o.status] !== undefined).length}</span>
          </div>
          {isKasir && (
            <div className="pos-kr">
              <span>Dibatalkan</span>
              <span>{cancelledOrders.length}</span>
            </div>
          )}
        </section>

        {isKasir && (
          <section className="pos-p2">
            <h2>Pendapatan</h2>
            <p className="kk-display" style={{ fontSize: "34px", fontWeight: 800, margin: "0 0 10px" }}>
              {fmtRp(revenueStats.total)}
            </p>
            <div className="pos-kr">
              <span>Tunai</span>
              <span>{fmtRp(revenueStats.cash)}</span>
            </div>
            <div className="pos-kr">
              <span>QRIS</span>
              <span>{fmtRp(revenueStats.qris)}</span>
            </div>
            <div className="pos-kr">
              <span>Belum dibayar</span>
              <span>{fmtRp(revenueStats.unpaid)}</span>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
