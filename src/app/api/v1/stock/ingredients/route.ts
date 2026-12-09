import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getPosSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import {
  createIngredientSchema,
  createNewIngredient,
  getStockSnapshot,
} from "@/server/services/web-pos/posStockService";

export async function GET(request: Request) {
  try {
    await hydrateFromDatabase();
    return apiSuccess(getStockSnapshot(await getPosSession(request)));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await hydrateFromDatabase();
    const input = createIngredientSchema.parse(await request.json());
    return apiSuccess(
      createNewIngredient(await getPosSession(request), input),
      201,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
