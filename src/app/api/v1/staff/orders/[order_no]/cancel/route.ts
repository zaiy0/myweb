import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getPosSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { cancelStaffOrder } from "@/server/services/web-pos/posOrderService";
import { z } from "zod";

export async function POST(
  request: Request,
  context: { params: Promise<{ order_no: string }> },
) {
  try {
    await hydrateFromDatabase();
    const { order_no } = await context.params;
    const body = z
      .object({
        reason: z.string().trim().min(1),
        note: z.string().trim().max(200).optional(),
        supervisor_pin: z.string().trim().optional(),
      })
      .parse(await request.json());
    return apiSuccess(
      await cancelStaffOrder(
        await getPosSession(request),
        order_no,
        body.reason,
        body.note,
        body.supervisor_pin,
      ),
    );
  } catch (error) {
    return handleApiError(error);
  }
}
