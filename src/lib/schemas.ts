import { MAX_ITEM_QUANTITY } from "@/lib/constants";
import { z } from "zod";

export const cartLineSchema = z.object({
  productId: z.number().int().positive(),
  quantity: z.number().int().min(1).max(MAX_ITEM_QUANTITY),
  temperatureId: z.number().int().positive(),
  sugarId: z.number().int().positive(),
  toppingIds: z.array(z.number().int().positive()).max(10),
});

export const quoteRequestSchema = z.object({
  items: z.array(cartLineSchema).min(1, "Keranjang masih kosong."),
  promoCode: z.string().trim().max(30).optional(),
});

export const createOrderSchema = quoteRequestSchema
  .extend({
    orderType: z.enum(["PICKUP", "DINE_IN"]),
    paymentMethod: z.enum(["QRIS", "CASHIER"]),
    customerName: z.string().trim().min(2, "Nama minimal 2 karakter.").max(60),
    whatsapp: z
      .string()
      .trim()
      .regex(/^(\+62|62|0)8[0-9]{7,12}$/, "Nomor WhatsApp tidak valid."),
    tableNumber: z.string().trim().max(10).optional(),
    pickupTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Format waktu tidak valid.")
      .optional(),
  })
  .superRefine((value, ctx) => {
    if (value.orderType === "DINE_IN" && !value.tableNumber) {
      ctx.addIssue({
        code: "custom",
        path: ["tableNumber"],
        message: "Nomor meja wajib diisi.",
      });
    }
    if (value.orderType === "PICKUP" && !value.pickupTime) {
      ctx.addIssue({
        code: "custom",
        path: ["pickupTime"],
        message: "Waktu ambil wajib diisi.",
      });
    }
  });

export type QuoteRequest = z.infer<typeof quoteRequestSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
