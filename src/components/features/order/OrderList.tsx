"use client";

import { OrderCard } from "@/components/features/order/OrderCard";
import { getStoredOrderCodes } from "@/lib/orderHistory";
import type { OrderView } from "@/types";
import Link from "next/link";
import { useEffect, useState } from "react";

const POLL_INTERVAL_MS = 5000;

export function OrderList({ newCode }: { newCode?: string }) {
  const [orders, setOrders] = useState<OrderView[] | null>(null);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const codes = getStoredOrderCodes();
    if (codes.length === 0) {
      setOrders([]);
      return;
    }

    let isActive = true;
    const load = async () => {
      try {
        const response = await fetch(`/api/orders?codes=${codes.join(",")}`, {
          cache: "no-store",
        });
        if (!response.ok) throw new Error();
        const data = (await response.json()) as { orders: OrderView[] };
        if (isActive) {
          setOrders(data.orders);
          setHasError(false);
        }
      } catch {
        if (isActive) setHasError(true);
      }
    };

    load();
    const timer = setInterval(load, POLL_INTERVAL_MS);
    return () => {
      isActive = false;
      clearInterval(timer);
    };
  }, []);

  if (orders === null) {
    return <p className="text-coffee-700">{hasError ? "Gagal memuat pesanan." : "Memuat pesanan…"}</p>;
  }

  if (orders.length === 0) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center">
        <p className="text-coffee-700">Belum ada pesanan.</p>
        <Link href="/#menu" className="mt-3 inline-block font-semibold text-coffee-600 underline">
          Pesan sekarang
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {hasError && (
        <p className="text-sm text-red-700">Koneksi bermasalah, mencoba lagi…</p>
      )}
      {orders.map((order) => (
        <OrderCard key={order.code} order={order} highlight={order.code === newCode} />
      ))}
    </div>
  );
}
