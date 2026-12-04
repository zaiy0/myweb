import { loginAction, logoutAction } from "@/app/barista/actions";
import { AutoRefresh } from "@/components/features/barista/AutoRefresh";
import { AvailabilityPanel } from "@/components/features/barista/AvailabilityPanel";
import { BaristaOrderCard } from "@/components/features/barista/BaristaOrderCard";
import { Button } from "@/components/ui/Button";
import { ACTIVE_ORDER_STATUSES, ORDER_STATUS_LABEL } from "@/lib/constants";
import { isBaristaAuthenticated } from "@/lib/baristaAuth";
import { getMenu } from "@/services/menuService";
import { getActiveOrders } from "@/services/orderService";

export const dynamic = "force-dynamic";
export const metadata = { title: "Barista – Kopi Kami" };

export default async function BaristaPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  if (!(await isBaristaAuthenticated())) {
    const { error } = await searchParams;
    return <LoginForm hasError={Boolean(error)} />;
  }

  const [orders, menu] = await Promise.all([getActiveOrders(), getMenu()]);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8">
      <AutoRefresh />
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Pesanan masuk</h1>
        <form action={logoutAction}>
          <Button type="submit" variant="ghost">
            Keluar
          </Button>
        </form>
      </div>

      <div className="grid gap-6 lg:grid-cols-4">
        {ACTIVE_ORDER_STATUSES.map((status) => {
          const group = orders.filter((order) => order.status === status);
          return (
            <section key={status} aria-label={ORDER_STATUS_LABEL[status]}>
              <h2 className="mb-2 font-bold">
                {ORDER_STATUS_LABEL[status]} ({group.length})
              </h2>
              <div className="space-y-3">
                {group.length === 0 && (
                  <p className="text-sm text-coffee-700">Kosong.</p>
                )}
                {group.map((order) => (
                  <BaristaOrderCard key={order.code} order={order} />
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <section>
        <h2 className="mb-2 text-xl font-bold">Ketersediaan menu</h2>
        <AvailabilityPanel products={menu.products} />
      </section>
    </div>
  );
}

function LoginForm({ hasError }: { hasError: boolean }) {
  return (
    <form
      action={loginAction}
      className="mx-auto mt-16 max-w-sm space-y-4 rounded-3xl bg-white p-6 shadow-sm"
    >
      <h1 className="text-xl font-bold">Masuk barista</h1>
      <label className="block text-sm font-semibold">
        PIN
        <input
          name="pin"
          type="password"
          required
          autoComplete="current-password"
          className="mt-1 w-full rounded-xl border border-latte px-4 py-2.5"
        />
      </label>
      {hasError && (
        <p role="alert" className="text-sm text-red-700">
          PIN salah.
        </p>
      )}
      <Button type="submit" fullWidth>
        Masuk
      </Button>
    </form>
  );
}
