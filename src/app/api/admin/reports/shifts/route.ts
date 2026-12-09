import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getAdminSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { getAdminShiftsReport } from "@/server/services/web-admin/adminService";

export async function GET(request: Request) {
  try {
    await hydrateFromDatabase();
    const url = new URL(request.url);
    return apiSuccess(
      getAdminShiftsReport(
        await getAdminSession(request),
        url.searchParams.get("range"),
        url.searchParams.get("from"),
        url.searchParams.get("to"),
      ),
    );
  } catch (error) {
    return handleApiError(error);
  }
}
