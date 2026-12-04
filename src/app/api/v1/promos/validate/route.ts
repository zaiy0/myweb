import { handleV1Error } from "@/lib/apiResponse";
import { validateV1Promo } from "@/services/v1MenuService";
import { NextResponse } from "next/server";
import { z } from "zod";

const promoSchema = z.object({
  code: z.string(),
  subtotal: z.number().int().min(0),
});

export async function POST(request: Request) {
  try {
    const { code, subtotal } = promoSchema.parse(await request.json());
    const result = await validateV1Promo(code, subtotal);
    return NextResponse.json(result);
  } catch (error) {
    return handleV1Error(error);
  }
}
