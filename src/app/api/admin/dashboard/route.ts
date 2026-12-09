import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getAdminSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { getAdminDashboard } from "@/server/services/web-admin/adminService";

export async function GET(request: Request) {
  try {
    await hydrateFromDatabase();
    return apiSuccess(getAdminDashboard(await getAdminSession(request)));
  } catch (error) {
    return handleApiError(error);
  }
}
