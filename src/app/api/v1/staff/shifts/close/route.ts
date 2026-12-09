import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getPosSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { closePosShift } from "@/server/services/web-pos/posShiftService";

export async function POST(request: Request) {
  try {
    await hydrateFromDatabase();
    return apiSuccess(
      await closePosShift(await getPosSession(request), await request.json()),
    );
  } catch (error) {
    return handleApiError(error);
  }
}
