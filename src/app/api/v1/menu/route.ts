import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { getV1Menu } from "@/server/services/web-pembeli/customerMenuService";

export async function GET() {
  try {
    await hydrateFromDatabase();
    return apiSuccess(await getV1Menu());
  } catch (error) {
    return handleApiError(error);
  }
}
