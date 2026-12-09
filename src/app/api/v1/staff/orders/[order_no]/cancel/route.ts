import { handleV1Error } from "@/lib/apiResponse";
import { getPosSession } from "@/lib/googleAuth";
import { cancelStaffOrder } from "@/services/posService";
import { NextResponse } from "next/server";
import { z } from "zod";

const cancelSchema = z.object({
  reason: z.string().trim().min(1, "Pilih alasan pembatalan."),
  note: z.string().trim().max(80).optional(),
  supervisor_pin: z.string().trim().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ order_no: string }> },
) {
  try {
    const session = await getPosSession();
    const { order_no } = await context.params;
    const { reason, note, supervisor_pin } = cancelSchema.parse(
      await request.json(),
    );
    const order = await cancelStaffOrder(
      session,
      order_no,
      reason,
      note,
      supervisor_pin,
    );
    return NextResponse.json(order);
  } catch (error) {
    return handleV1Error(error);
  }
}
