import { randomInt } from "node:crypto";
import {
  ACTIVE_ORDER_STATUSES,
  CLOSING_MINUTES,
  NEXT_ORDER_STATUS,
  OPENING_MINUTES,
} from "@/lib/constants";
import { DomainError } from "@/lib/errors";
import type { CreateOrderInput } from "@/lib/schemas";
import {
  createOrderWithItems,
  findOrdersByCodes,
  findOrdersByStatuses,
  findOrderStatus,
  updateOrderStatus,
} from "@/repositories/orderRepository";
import { buildQuote } from "@/services/quoteService";
import type { OrderView } from "@/types";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MAX_CODE_ATTEMPTS = 5;
const UNIQUE_VIOLATION = "23505";

function generateOrderCode(): string {
  const suffix = Array.from(
    { length: 4 },
    () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)],
  ).join("");
  return `KS-${suffix}`;
}

function assertPickupTimeWithinHours(time: string): void {
  const [hours, minutes] = time.split(":").map(Number);
  const total = hours * 60 + minutes;
  if (total < OPENING_MINUTES || total > CLOSING_MINUTES) {
    throw new DomainError("Waktu ambil harus dalam jam buka (08.00–21.00).");
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: string }).code === UNIQUE_VIOLATION
  );
}

export async function createOrder(input: CreateOrderInput): Promise<string> {
  if (input.orderType === "PICKUP" && input.pickupTime) {
    assertPickupTimeWithinHours(input.pickupTime);
  }

  const quote = await buildQuote(input.items, input.promoCode);

  // QRIS pada prototipe dianggap langsung lunas.
  const isPaid = input.paymentMethod === "QRIS";

  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const code = generateOrderCode();
    try {
      await createOrderWithItems({
        code,
        customerName: input.customerName,
        whatsapp: input.whatsapp,
        orderType: input.orderType,
        tableNumber: input.orderType === "DINE_IN" ? input.tableNumber ?? null : null,
        pickupTime: input.orderType === "PICKUP" ? input.pickupTime ?? null : null,
        paymentMethod: input.paymentMethod,
        paymentStatus: isPaid ? "PAID" : "PENDING",
        status: isPaid ? "PAID" : "PENDING_PAYMENT",
        quote,
      });
      return code;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
    }
  }
  throw new DomainError("Gagal membuat kode pesanan. Coba lagi.", 500);
}

export function getOrdersByCodes(codes: string[]): Promise<OrderView[]> {
  return codes.length ? findOrdersByCodes(codes) : Promise.resolve([]);
}

export function getActiveOrders(): Promise<OrderView[]> {
  return findOrdersByStatuses(ACTIVE_ORDER_STATUSES);
}

export async function advanceOrder(code: string): Promise<void> {
  const current = await findOrderStatus(code);
  if (!current) throw new DomainError("Pesanan tidak ditemukan.", 404);
  const next = NEXT_ORDER_STATUS[current];
  if (!next) throw new DomainError("Pesanan tidak bisa dimajukan lagi.");
  await updateOrderStatus(code, next, current === "PENDING_PAYMENT" ? "PAID" : undefined);
}

export async function cancelOrder(code: string): Promise<void> {
  const current = await findOrderStatus(code);
  if (!current) throw new DomainError("Pesanan tidak ditemukan.", 404);
  if (current !== "PENDING_PAYMENT") {
    throw new DomainError("Hanya pesanan yang belum dibayar yang bisa dibatalkan.");
  }
  await updateOrderStatus(code, "CANCELLED");
}
