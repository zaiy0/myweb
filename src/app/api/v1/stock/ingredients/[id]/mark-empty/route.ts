import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getPosSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { markIngredientEmpty } from "@/server/services/web-pos/posStockService";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await hydrateFromDatabase();
    const { id } = await context.params;
    return apiSuccess(
      await markIngredientEmpty(await getPosSession(request), id),
    );
  } catch (error) {
    return handleApiError(error);
  }
}
