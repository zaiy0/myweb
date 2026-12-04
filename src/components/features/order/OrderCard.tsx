import { StatusBadge } from "@/components/features/order/StatusBadge";
import { formatOptionsSummary, formatRupiah } from "@/lib/format";
import type { OrderView } from "@/types";

export function OrderItemsList({ order }: { order: OrderView }) {
  return (
    <ul className="space-y-1 text-sm">
      {order.items.map((item, index) => (
        <li key={index} className="flex justify-between gap-3">
          <span>
            {item.quantity}× {item.productName}
            <span className="block text-xs text-coffee-700">
              {formatOptionsSummary([item.temperature, item.sugar, ...item.toppings])}
            </span>
          </span>
          <span>{formatRupiah(item.unitPrice * item.quantity)}</span>
        </li>
      ))}
    </ul>
  );
}

export function OrderCard({
  order,
  highlight = false,
}: {
  order: OrderView;
  highlight?: boolean;
}) {
  const isReady = order.status === "READY";
  return (
    <article
      className={`rounded-2xl border bg-white p-4 shadow-sm ${
        isReady ? "border-green-500" : highlight ? "border-coffee-500" : "border-latte"
      }`}
    >
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-coffee-700">Nomor pesanan</p>
          <p className={`font-extrabold tracking-wider ${isReady ? "text-4xl text-green-700" : "text-2xl"}`}>
            {order.code}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </header>

      {isReady && (
        <p className="mt-2 rounded-xl bg-green-100 px-3 py-2 text-sm text-green-800">
          Pesananmu siap! Tunjukkan nomor ini ke barista.
        </p>
      )}

      <div className="my-3 border-t border-latte pt-3">
        <OrderItemsList order={order} />
      </div>

      <footer className="space-y-1 text-sm text-coffee-700">
        <p>
          {order.orderType === "DINE_IN"
            ? `Makan di tempat · Meja ${order.tableNumber}`
            : `Ambil sendiri · ${order.pickupTime}`}
        </p>
        <p>
          {order.paymentMethod === "QRIS" ? "QRIS / e-wallet" : "Bayar di kasir"}
          {" · "}
          {order.paymentStatus === "PAID" ? "Lunas" : "Belum dibayar"}
        </p>
        <p className="font-bold text-coffee-900">Total {formatRupiah(order.total)}</p>
      </footer>
    </article>
  );
}
