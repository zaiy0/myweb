"use client";

import { useCart } from "@/components/features/cart/CartProvider";
import { Button } from "@/components/ui/Button";
import { formatRupiah } from "@/lib/format";
import { saveOrderCode } from "@/lib/orderHistory";
import type { OrderType, PaymentMethod } from "@/types";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

interface CheckoutFormProps {
  promoCode?: string;
  total: number;
  onBack: () => void;
  onDone: () => void;
}

const inputClass =
  "mt-1 w-full rounded-xl border border-latte bg-white px-4 py-2.5 text-sm";

export function CheckoutForm({
  promoCode,
  total,
  onBack,
  onDone,
}: CheckoutFormProps) {
  const { lines, clearCart } = useCart();
  const router = useRouter();
  const [orderType, setOrderType] = useState<OrderType>("PICKUP");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("QRIS");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsSubmitting(true);
    setError(null);

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: lines,
          promoCode,
          orderType,
          paymentMethod,
          customerName: form.get("customerName"),
          whatsapp: form.get("whatsapp"),
          tableNumber: orderType === "DINE_IN" ? form.get("tableNumber") : undefined,
          pickupTime: orderType === "PICKUP" ? form.get("pickupTime") : undefined,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error ?? "Gagal membuat pesanan.");
        return;
      }
      saveOrderCode(data.code);
      clearCart();
      onDone();
      router.push(`/pesanan?baru=${data.code}`);
    } catch {
      setError("Koneksi bermasalah. Coba lagi.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <Choice
        label="Jenis pesanan"
        value={orderType}
        onChange={setOrderType}
        options={[
          { value: "PICKUP", label: "Ambil sendiri" },
          { value: "DINE_IN", label: "Makan di tempat" },
        ]}
      />
      <Choice
        label="Pembayaran"
        value={paymentMethod}
        onChange={setPaymentMethod}
        options={[
          { value: "QRIS", label: "QRIS / e-wallet" },
          { value: "CASHIER", label: "Bayar di kasir" },
        ]}
      />
      <p className="text-xs text-coffee-700">
        QRIS tampil setelah pesanan dibuat (belum aktif di prototipe, dianggap lunas).
      </p>

      <label className="block text-sm font-semibold">
        Nama
        <input name="customerName" required minLength={2} className={inputClass} />
      </label>
      <label className="block text-sm font-semibold">
        Nomor WhatsApp
        <input
          name="whatsapp"
          type="tel"
          required
          placeholder="0812xxxxxxxx"
          className={inputClass}
        />
      </label>
      {orderType === "DINE_IN" ? (
        <label className="block text-sm font-semibold">
          Nomor meja
          <input name="tableNumber" required maxLength={10} className={inputClass} />
        </label>
      ) : (
        <label className="block text-sm font-semibold">
          Waktu ambil
          <input
            name="pickupTime"
            type="time"
            required
            min="08:00"
            max="21:00"
            className={inputClass}
          />
        </label>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-red-100 px-4 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      <div className="flex gap-2">
        <Button type="button" variant="secondary" onClick={onBack}>
          Kembali
        </Button>
        <Button type="submit" fullWidth disabled={isSubmitting}>
          {isSubmitting ? "Memproses…" : `Buat pesanan · ${formatRupiah(total)}`}
        </Button>
      </div>
    </form>
  );
}

function Choice<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string }[];
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold">{label}</legend>
      <div className="flex gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={`flex-1 rounded-xl border px-3 py-2 text-sm transition ${
              value === option.value
                ? "border-coffee-600 bg-coffee-600 text-white"
                : "border-latte bg-white"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
