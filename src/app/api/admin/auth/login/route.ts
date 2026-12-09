import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { setAdminSession } from "@/server/lib/auth";
import { checkRateLimit } from "@/server/middleware/rateLimit";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { authenticateAdmin } from "@/server/services/web-admin/adminService";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "admin-login", 10, 60_000);
  if (limited) return limited;
  try {
    await hydrateFromDatabase();
    const session = authenticateAdmin(await request.json());
    await setAdminSession(session);
    return apiSuccess({ ok: true, user: session });
  } catch (error) {
    return handleApiError(error);
  }
}
