import { handleV1Error } from "@/lib/apiResponse";
import { checkRateLimit } from "@/lib/rateLimit";
import { getV1OrderStatus } from "@/services/v1OrderService";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ order_no: string }> },
) {
  const limited = checkRateLimit(request, "orders:track", 40, 60_000);
  if (limited) return limited;

  try {
    const { order_no } = await context.params;
    const token = request.headers.get("X-Tracking-Token");
    const phone = new URL(request.url).searchParams.get("phone");
    const status = await getV1OrderStatus(order_no, { token, phone });
    return NextResponse.json(status);
  } catch (error) {
    return handleV1Error(error);
  }
}
