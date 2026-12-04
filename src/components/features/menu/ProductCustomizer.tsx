"use client";

import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { formatOptionsSummary, formatRupiah } from "@/lib/format";
import { calculateUnitPrice } from "@/lib/pricing";
import { useCart } from "@/components/features/cart/CartProvider";
import type { MenuOption, Product } from "@/types";
import { useState } from "react";

interface ProductCustomizerProps {
  product: Product | null;
  options: MenuOption[];
  onClose: () => void;
}

const byType = (options: MenuOption[], type: MenuOption["type"]) =>
  options.filter((option) => option.type === type);

export function ProductCustomizer({
  product,
  options,
  onClose,
}: ProductCustomizerProps) {
  // Dipasang ulang (via key) tiap produk berganti, sehingga state selalu segar.
  return (
    <Modal title={product?.name ?? ""} isOpen={product !== null} onClose={onClose}>
      {product && (
        <CustomizerForm
          key={product.id}
          product={product}
          options={options}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}

function CustomizerForm({
  product,
  options,
  onClose,
}: {
  product: Product;
  options: MenuOption[];
  onClose: () => void;
}) {
  const { addLine, openCart } = useCart();
  const temperatures = byType(options, "TEMPERATURE");
  const sugars = byType(options, "SUGAR");
  const toppings = byType(options, "TOPPING");

  const [temperatureId, setTemperatureId] = useState(temperatures[0]?.id ?? 0);
  const [sugarId, setSugarId] = useState(
    (sugars.find((s) => s.name === "Normal") ?? sugars[0])?.id ?? 0,
  );
  const [toppingIds, setToppingIds] = useState<number[]>([]);
  const [quantity, setQuantity] = useState(1);

  const toppingPrices = toppings
    .filter((topping) => toppingIds.includes(topping.id))
    .map((topping) => topping.extraPrice);
  const unitPrice = calculateUnitPrice(product.basePrice, toppingPrices);

  const toggleTopping = (id: number) =>
    setToppingIds((current) =>
      current.includes(id) ? current.filter((t) => t !== id) : [...current, id],
    );

  const handleAdd = () => {
    const nameOf = (list: MenuOption[], id: number) =>
      list.find((option) => option.id === id)?.name ?? "";
    addLine({
      productId: product.id,
      productName: product.name,
      quantity,
      temperatureId,
      sugarId,
      toppingIds,
      optionsSummary: formatOptionsSummary([
        nameOf(temperatures, temperatureId),
        nameOf(sugars, sugarId),
        ...toppings.filter((t) => toppingIds.includes(t.id)).map((t) => t.name),
      ]),
    });
    onClose();
    openCart();
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-coffee-700">{product.description}</p>

      <ChoiceGroup label="Suhu">
        {temperatures.map((option) => (
          <ChoiceChip
            key={option.id}
            selected={temperatureId === option.id}
            onClick={() => setTemperatureId(option.id)}
          >
            {option.name}
          </ChoiceChip>
        ))}
      </ChoiceGroup>

      <ChoiceGroup label="Gula">
        {sugars.map((option) => (
          <ChoiceChip
            key={option.id}
            selected={sugarId === option.id}
            onClick={() => setSugarId(option.id)}
          >
            {option.name}
          </ChoiceChip>
        ))}
      </ChoiceGroup>

      <ChoiceGroup label="Topping">
        {toppings.map((option) => (
          <ChoiceChip
            key={option.id}
            selected={toppingIds.includes(option.id)}
            onClick={() => toggleTopping(option.id)}
          >
            {option.name} +{formatRupiah(option.extraPrice)}
          </ChoiceChip>
        ))}
      </ChoiceGroup>

      <div className="flex items-center justify-between">
        <span className="font-semibold">Jumlah</span>
        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            aria-label="Kurangi"
            disabled={quantity <= 1}
            onClick={() => setQuantity((q) => q - 1)}
          >
            −
          </Button>
          <span className="w-6 text-center font-semibold">{quantity}</span>
          <Button
            variant="secondary"
            aria-label="Tambah"
            onClick={() => setQuantity((q) => q + 1)}
          >
            +
          </Button>
        </div>
      </div>

      <Button fullWidth onClick={handleAdd}>
        Tambah ke keranjang · {formatRupiah(unitPrice * quantity)}
      </Button>
    </div>
  );
}

function ChoiceGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset>
      <legend className="mb-2 font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function ChoiceChip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={`rounded-full border px-4 py-1.5 text-sm transition ${
        selected
          ? "border-coffee-600 bg-coffee-600 text-white"
          : "border-latte bg-white hover:border-coffee-500"
      }`}
    >
      {children}
    </button>
  );
}
