import { Badge } from "@/components/ui/Badge";
import { formatRupiah } from "@/lib/format";
import type { Product } from "@/types";

interface ProductCardProps {
  product: Product;
  emoji: string;
  onSelect: (product: Product) => void;
}

export function ProductCard({ product, emoji, onSelect }: ProductCardProps) {
  const soldOut = !product.isAvailable;
  return (
    <button
      type="button"
      disabled={soldOut}
      onClick={() => onSelect(product)}
      className="flex w-full items-center gap-4 rounded-2xl border border-latte bg-white p-4 text-left shadow-sm transition hover:border-coffee-500 disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-latte text-3xl">
        {emoji}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2">
          <span className="font-semibold">{product.name}</span>
          {soldOut && <Badge tone="danger">Habis</Badge>}
        </span>
        <span className="block truncate text-sm text-coffee-700">
          {product.description}
        </span>
        <span className="mt-1 block font-semibold text-coffee-600">
          {formatRupiah(product.basePrice)}
        </span>
      </span>
    </button>
  );
}
