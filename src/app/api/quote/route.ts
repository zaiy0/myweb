import { handleApiError } from "@/lib/apiError";
import { quoteRequestSchema } from "@/lib/schemas";
import { buildQuote } from "@/services/quoteService";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const { items, promoCode } = quoteRequestSchema.parse(await request.json());
    return NextResponse.json(await buildQuote(items, promoCode));
  } catch (error) {
    return handleApiError(error);
  }
}
