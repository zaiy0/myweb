import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { getV1OrderStatus } from "@/server/services/web-pembeli/customerOrderService";

export async function GET(
  request: Request,
  context: { params: Promise<{ order_no: string }> },
) {
  try {
    await hydrateFromDatabase();
    const { order_no } = await context.params;
    const url = new URL(request.url);
    const token =
      request.headers.get("X-Tracking-Token") ?? url.searchParams.get("token");
    const phone = url.searchParams.get("phone");
    return apiSuccess(await getV1OrderStatus(order_no, { token, phone }));
  } catch (error) {
    return handleApiError(error);
  }
}
