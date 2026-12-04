import { OrderList } from "@/components/features/order/OrderList";

export const metadata = { title: "Pesanan saya – Kopi Kami" };

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ baru?: string }>;
}) {
  const { baru } = await searchParams;
  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <h1 className="mb-1 text-2xl font-bold">Pesanan saya</h1>
      <p className="mb-5 text-coffee-700">Status diperbarui otomatis.</p>
      <OrderList newCode={baru} />
    </div>
  );
}
