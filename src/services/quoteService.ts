import { DomainError } from "@/lib/errors";
import {
  calculateDiscount,
  calculateLineTotal,
  calculateUnitPrice,
} from "@/lib/pricing";
import { findActivePromoByCode } from "@/repositories/promoRepository";
import {
  findOptionsByIds,
  findProductsByIds,
} from "@/repositories/productRepository";
import type {
  CartLineInput,
  MenuOption,
  OptionType,
  Quote,
  QuoteLine,
} from "@/types";

function pickOption(
  options: Map<number, MenuOption>,
  id: number,
  type: OptionType,
): MenuOption {
  const option = options.get(id);
  if (!option || option.type !== type) {
    throw new DomainError("Pilihan menu tidak valid.");
  }
  return option;
}

/** Menghitung ulang seluruh harga di server. Sumber kebenaran total pesanan. */
export async function buildQuote(
  items: CartLineInput[],
  promoCode?: string,
): Promise<Quote> {
  const productIds = [...new Set(items.map((item) => item.productId))];
  const optionIds = [
    ...new Set(
      items.flatMap((item) => [
        item.temperatureId,
        item.sugarId,
        ...item.toppingIds,
      ]),
    ),
  ];

  const [products, options] = await Promise.all([
    findProductsByIds(productIds),
    findOptionsByIds(optionIds),
  ]);
  const productMap = new Map(products.map((product) => [product.id, product]));
  const optionMap = new Map(options.map((option) => [option.id, option]));

  const lines = items.map((item): QuoteLine => {
    const product = productMap.get(item.productId);
    if (!product) throw new DomainError("Menu tidak ditemukan.");
    if (!product.isAvailable) {
      throw new DomainError(`${product.name} sedang habis.`);
    }

    const temperature = pickOption(optionMap, item.temperatureId, "TEMPERATURE");
    const sugar = pickOption(optionMap, item.sugarId, "SUGAR");
    const toppings = [...new Set(item.toppingIds)].map((id) =>
      pickOption(optionMap, id, "TOPPING"),
    );

    const unitPrice = calculateUnitPrice(
      product.basePrice,
      toppings.map((topping) => topping.extraPrice),
    );
    return {
      productId: product.id,
      productName: product.name,
      quantity: item.quantity,
      unitPrice,
      lineTotal: calculateLineTotal(unitPrice, item.quantity),
      temperature: temperature.name,
      sugar: sugar.name,
      toppings: toppings.map((topping) => topping.name),
    };
  });

  const subtotal = lines.reduce((sum, line) => sum + line.lineTotal, 0);

  const code = promoCode?.trim();
  const promo = code ? await findActivePromoByCode(code) : null;
  if (code && !promo) throw new DomainError("Kode promo tidak valid.");

  const discount = calculateDiscount(subtotal, promo);
  return {
    lines,
    subtotal,
    discount,
    total: subtotal - discount,
    promoCode: promo?.code ?? null,
  };
}
