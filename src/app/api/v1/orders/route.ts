import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { checkRateLimit } from "@/server/middleware/rateLimit";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { createV1Order, v1OrderCreateSchema } from "@/server/services/web-pembeli/customerOrderService";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "create-order", 20, 60_000);
  if (limited) return limited;
  try {
    await hydrateFromDatabase();
    const input = v1OrderCreateSchema.parse(await request.json());
    const idempotencyKey = request.headers.get("Idempotency-Key");
    return apiSuccess(await createV1Order(input, idempotencyKey), 201);
  } catch (error) {
    return handleApiError(error);
  }
}
