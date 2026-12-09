import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getPosSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import {
  createWalkInOrder,
  listStaffOrders,
  walkInOrderSchema,
} from "@/server/services/web-pos/posOrderService";

export async function GET(request: Request) {
  try {
    await hydrateFromDatabase();
    const orders = listStaffOrders(await getPosSession(request));
    return apiSuccess({ orders });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await hydrateFromDatabase();
    const input = walkInOrderSchema.parse(await request.json());
    const idempotencyKey = request.headers.get("Idempotency-Key");
    const created = await createWalkInOrder(
      await getPosSession(request),
      input,
      idempotencyKey,
    );
    return apiSuccess(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
