import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getPosSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { confirmCashPayment } from "@/server/services/web-pos/posOrderService";
import { z } from "zod";

export async function POST(
  request: Request,
  context: { params: Promise<{ order_no: string }> },
) {
  try {
    await hydrateFromDatabase();
    const { order_no } = await context.params;
    const { cash_received } = z
      .object({ cash_received: z.number().int().min(0) })
      .parse(await request.json());
    return apiSuccess(
      await confirmCashPayment(await getPosSession(request), order_no, cash_received),
    );
  } catch (error) {
    return handleApiError(error);
  }
}
