"use client";

import { useStore } from "@/components/web-pembeli/context/CustomerStoreProvider";
import { fmtRp } from "@/lib/format";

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

export function CustomerOrdersView() {
  const { orders } = useStore();

  if (orders.length === 0) {
    return <p className="kk-sub">Belum ada pesanan.</p>;
  }

  return (
    <div>
      {orders.map((order, orderIndex) => {
        const isCancelled = order.status === "cancelled";
        const isReady = !isCancelled && order.step > 2;
        return (
          <div
            key={`${order.order_no}-${order.tracking_token || orderIndex}`}
            className="kk-oc"
          >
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

            <p
              className="kk-sub"
              style={{ marginBottom: "12px", marginTop: isCancelled ? "10px" : 0 }}
            >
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
                  {item.options.length > 0 ? ` (${item.options.join(", ")})` : ""}
                </li>
              ))}
            </ul>

            <div className="kk-row" style={{ margin: 0, flexWrap: "wrap" }}>
              <span className="kk-sub">
                {order.order_type === "dine_in"
                  ? `Meja ${order.table_no}`
                  : "Ambil sendiri"}
                {" · "}
                {order.payment_method === "cash" ? "Bayar di kasir" : "QRIS"}
                {" · "}
                {order.when}
              </span>
              <span className="kk-price">{fmtRp(order.total)}</span>
            </div>

            {!isReady && !isCancelled && (
              <p style={{ color: "var(--mu)", fontSize: "13px", margin: "12px 0 0" }}>
                Status diperbarui otomatis saat kasir &amp; barista memproses pesananmu.
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
