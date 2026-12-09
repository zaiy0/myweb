import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getAdminSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { reviewAdminWaste } from "@/server/services/web-admin/adminService";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await hydrateFromDatabase();
    const { id } = await context.params;
    const waste = await reviewAdminWaste(
      await getAdminSession(request),
      id,
      await request.json(),
    );
    return apiSuccess({ waste });
  } catch (error) {
    return handleApiError(error);
  }
}
