import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getPosSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { getActivePosShift } from "@/server/services/web-pos/posShiftService";

export async function GET(request: Request) {
  try {
    await hydrateFromDatabase();
    const shift = getActivePosShift(await getPosSession(request));
    return apiSuccess({ shift });
  } catch (error) {
    return handleApiError(error);
  }
}
