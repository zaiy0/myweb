import { handleV1Error } from "@/lib/apiResponse";
import { checkRateLimit } from "@/lib/rateLimit";
import { createV1Order, v1OrderCreateSchema } from "@/services/v1OrderService";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "orders:create", 15, 60_000);
  if (limited) return limited;

  try {
    const input = v1OrderCreateSchema.parse(await request.json());
    const idempotencyKey = request.headers.get("Idempotency-Key");
    const created = await createV1Order(input, idempotencyKey);
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handleV1Error(error);
  }
}
