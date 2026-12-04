"use client";

import { CheckoutForm } from "@/components/features/cart/CheckoutForm";
import { useCart } from "@/components/features/cart/CartProvider";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { formatRupiah } from "@/lib/format";
import type { Quote } from "@/types";
import { useEffect, useState } from "react";

export function CartSheet() {
  const { lines, isOpen, closeCart, changeQuantity, removeLine } = useCart();
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState<string | undefined>();
  const [promoError, setPromoError] = useState<string | null>(null);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [step, setStep] = useState<"cart" | "checkout">("cart");

  // Ambil total otoritatif dari server setiap isi keranjang / promo berubah.
  useEffect(() => {
    if (!isOpen || lines.length === 0) return;
    const controller = new AbortController();
    const request = (promoCode?: string) =>
      fetch("/api/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: lines, promoCode }),
        signal: controller.signal,
      });

    (async () => {
      try {
        let response = await request(appliedPromo);
        if (!response.ok && appliedPromo) {
          setPromoError("Kode promo tidak valid.");
          setAppliedPromo(undefined);
          response = await request(undefined);
        } else if (appliedPromo) {
          setPromoError(null);
        }
        const data = await response.json();
        setQuote(response.ok ? (data as Quote) : null);
        if (!response.ok) setPromoError(data.error ?? null);
      } catch {
        // dibatalkan atau jaringan putus: abaikan, akan dicoba saat berubah lagi
      }
    })();
    return () => controller.abort();
  }, [isOpen, lines, appliedPromo]);

  const handleClose = () => {
    setStep("cart");
    closeCart();
  };

  const applyPromo = () => {
    setPromoError(null);
    setAppliedPromo(promoInput.trim() || undefined);
  };

  const activeQuote = lines.length > 0 ? quote : null;

  return (
    <Modal
      title={step === "cart" ? "Keranjang" : "Checkout"}
      isOpen={isOpen}
      onClose={handleClose}
    >
      {lines.length === 0 ? (
        <p className="py-8 text-center text-coffee-700">
          Keranjangmu masih kosong. Pilih menu dulu, yuk.
        </p>
      ) : step === "cart" ? (
        <div className="space-y-4">
          <ul className="divide-y divide-latte">
            {lines.map((line, index) => (
              <li key={line.key} className="flex items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{line.productName}</p>
                  <p className="text-sm text-coffee-700">{line.optionsSummary}</p>
                  <button
                    className="mt-1 text-xs text-red-700 underline"
                    onClick={() => removeLine(line.key)}
                  >
                    Hapus
                  </button>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className="text-sm font-semibold">
                    {activeQuote?.lines[index]
                      ? formatRupiah(activeQuote.lines[index].lineTotal)
                      : "…"}
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      className="!px-3 !py-1"
                      aria-label="Kurangi"
                      onClick={() => changeQuantity(line.key, -1)}
                    >
                      −
                    </Button>
                    <span className="w-5 text-center text-sm">{line.quantity}</span>
                    <Button
                      variant="secondary"
                      className="!px-3 !py-1"
                      aria-label="Tambah"
                      onClick={() => changeQuantity(line.key, 1)}
                    >
                      +
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <div>
            <label htmlFor="promo" className="text-sm font-semibold">
              Kode promo
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="promo"
                value={promoInput}
                onChange={(event) => setPromoInput(event.target.value)}
                placeholder="Contoh demo: SELA10"
                className="min-w-0 flex-1 rounded-full border border-latte bg-white px-4 py-2 text-sm"
              />
              <Button variant="secondary" onClick={applyPromo}>
                Pakai
              </Button>
            </div>
            {promoError && <p className="mt-1 text-sm text-red-700">{promoError}</p>}
          </div>

          <dl className="space-y-1 text-sm">
            <Row label="Subtotal" value={activeQuote?.subtotal} />
            <Row label="Diskon" value={activeQuote ? -activeQuote.discount : undefined} />
            <Row label="Total" value={activeQuote?.total} bold />
          </dl>

          <Button
            fullWidth
            disabled={!activeQuote}
            onClick={() => setStep("checkout")}
          >
            Checkout
          </Button>
        </div>
      ) : (
        <CheckoutForm
          promoCode={appliedPromo}
          total={activeQuote?.total ?? 0}
          onBack={() => setStep("cart")}
          onDone={handleClose}
        />
      )}
    </Modal>
  );
}

function Row({
  label,
  value,
  bold = false,
}: {
  label: string;
  value?: number;
  bold?: boolean;
}) {
  return (
    <div className={`flex justify-between ${bold ? "text-base font-bold" : ""}`}>
      <dt>{label}</dt>
      <dd>{value === undefined ? "…" : formatRupiah(value)}</dd>
    </div>
  );
}
