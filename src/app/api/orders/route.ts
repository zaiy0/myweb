import { handleApiError } from "@/lib/apiError";
import { createOrderSchema } from "@/lib/schemas";
import { createOrder, getOrdersByCodes } from "@/services/orderService";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const input = createOrderSchema.parse(await request.json());
    const code = await createOrder(input);
    return NextResponse.json({ code }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(request: Request) {
  try {
    const param = new URL(request.url).searchParams.get("codes") ?? "";
    const codes = param
      .split(",")
      .map((code) => code.trim().toUpperCase())
      .filter(Boolean)
      .slice(0, 20);
    return NextResponse.json({ orders: await getOrdersByCodes(codes) });
  } catch (error) {
    return handleApiError(error);
  }
}
