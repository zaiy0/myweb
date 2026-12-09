import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getPosSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { reportPosWaste } from "@/server/services/web-pos/posShiftService";

export async function POST(request: Request) {
  try {
    await hydrateFromDatabase();
    const waste = await reportPosWaste(
      await getPosSession(request),
      await request.json(),
    );
    return apiSuccess({ waste }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
