import { toggleAvailabilityAction } from "@/app/barista/actions";
import { Button } from "@/components/ui/Button";
import type { Product } from "@/types";

export function AvailabilityPanel({ products }: { products: Product[] }) {
  return (
    <ul className="divide-y divide-latte rounded-2xl border border-latte bg-white">
      {products.map((product) => (
        <li key={product.id} className="flex items-center justify-between gap-3 px-4 py-2">
          <span className={product.isAvailable ? "" : "text-coffee-700 line-through"}>
            {product.name}
          </span>
          <form action={toggleAvailabilityAction}>
            <input type="hidden" name="productId" value={product.id} />
            <input type="hidden" name="available" value={String(!product.isAvailable)} />
            <Button type="submit" variant="secondary" className="!px-3 !py-1">
              {product.isAvailable ? "Tandai habis" : "Tersedia lagi"}
            </Button>
          </form>
        </li>
      ))}
    </ul>
  );
}
