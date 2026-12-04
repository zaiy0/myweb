"use client";

import { useCart } from "@/components/features/cart/CartProvider";

export function CartButton() {
  const { itemCount, openCart } = useCart();
  return (
    <button
      onClick={openCart}
      aria-label={`Buka keranjang, ${itemCount} item`}
      className="relative rounded-full bg-coffee-600 px-4 py-2 text-sm font-semibold text-white hover:bg-coffee-700"
    >
      🛒 Keranjang
      {itemCount > 0 && (
        <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-xs text-coffee-700">
          {itemCount}
        </span>
      )}
    </button>
  );
}
