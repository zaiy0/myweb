import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getPosSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { completeBaristaOrder } from "@/server/services/web-pos/posOrderService";

export async function POST(
  request: Request,
  context: { params: Promise<{ order_no: string }> },
) {
  try {
    await hydrateFromDatabase();
    const { order_no } = await context.params;
    return apiSuccess(
      await completeBaristaOrder(await getPosSession(request), order_no),
    );
  } catch (error) {
    return handleApiError(error);
  }
}
