import {
  advanceOrderAction,
  cancelOrderAction,
} from "@/app/barista/actions";
import { OrderItemsList } from "@/components/features/order/OrderCard";
import { StatusBadge } from "@/components/features/order/StatusBadge";
import { Button } from "@/components/ui/Button";
import { NEXT_ACTION_LABEL } from "@/lib/constants";
import { formatRupiah } from "@/lib/format";
import type { OrderView } from "@/types";

export function BaristaOrderCard({ order }: { order: OrderView }) {
  const actionLabel = NEXT_ACTION_LABEL[order.status];
  return (
    <article className="rounded-2xl border border-latte bg-white p-4 shadow-sm">
      <header className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xl font-extrabold tracking-wider">{order.code}</p>
          <p className="text-sm text-coffee-700">
            {order.customerName} · {order.whatsapp}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </header>

      <p className="mt-2 text-sm text-coffee-700">
        {order.orderType === "DINE_IN"
          ? `Makan di tempat · Meja ${order.tableNumber}`
          : `Ambil sendiri · ${order.pickupTime}`}
        {" · "}
        {order.paymentMethod === "QRIS" ? "QRIS" : "Bayar di kasir"}
      </p>

      <div className="my-3 border-t border-latte pt-3">
        <OrderItemsList order={order} />
      </div>

      <p className="mb-3 text-sm font-bold">Total {formatRupiah(order.total)}</p>

      <div className="flex gap-2">
        {actionLabel && (
          <form action={advanceOrderAction} className="flex-1">
            <input type="hidden" name="code" value={order.code} />
            <Button type="submit" fullWidth>
              {actionLabel}
            </Button>
          </form>
        )}
        {order.status === "PENDING_PAYMENT" && (
          <form action={cancelOrderAction}>
            <input type="hidden" name="code" value={order.code} />
            <Button type="submit" variant="danger">
              Batalkan
            </Button>
          </form>
        )}
      </div>
    </article>
  );
}
