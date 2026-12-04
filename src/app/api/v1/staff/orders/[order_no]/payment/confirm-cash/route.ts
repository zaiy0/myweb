import { handleV1Error } from "@/lib/apiResponse";
import { getPosSession } from "@/lib/googleAuth";
import { confirmCashPayment } from "@/services/posService";
import { NextResponse } from "next/server";
import { z } from "zod";

const bodySchema = z.object({
  cash_received: z.number().int().min(0),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ order_no: string }> },
) {
  try {
    const session = await getPosSession();
    const { order_no } = await context.params;
    const { cash_received } = bodySchema.parse(await request.json());
    const order = await confirmCashPayment(session, order_no, cash_received);
    return NextResponse.json(order);
  } catch (error) {
    return handleV1Error(error);
  }
}
