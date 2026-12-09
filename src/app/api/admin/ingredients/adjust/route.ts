import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getAdminSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { adjustAdminIngredient } from "@/server/services/web-admin/adminService";

export async function POST(request: Request) {
  try {
    await hydrateFromDatabase();
    return apiSuccess(
      await adjustAdminIngredient(
        await getAdminSession(request),
        await request.json(),
      ),
    );
  } catch (error) {
    return handleApiError(error);
  }
}
