import { handleV1Error } from "@/lib/apiResponse";
import { getPosSession } from "@/lib/googleAuth";
import { completeBaristaOrder } from "@/services/posService";
import { NextResponse } from "next/server";

export async function POST(
  _request: Request,
  context: { params: Promise<{ order_no: string }> },
) {
  try {
    const session = await getPosSession();
    const { order_no } = await context.params;
    const order = await completeBaristaOrder(session, order_no);
    return NextResponse.json(order);
  } catch (error) {
    return handleV1Error(error);
  }
}
