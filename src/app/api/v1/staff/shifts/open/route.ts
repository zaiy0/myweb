import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getPosSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { openPosShift } from "@/server/services/web-pos/posShiftService";

export async function POST(request: Request) {
  try {
    await hydrateFromDatabase();
    const shift = await openPosShift(
      await getPosSession(request),
      await request.json(),
    );
    return apiSuccess({ shift }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
