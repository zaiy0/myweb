import { apiSuccess } from "@/server/lib/apiResponse";
import { clearAdminSession, clearPosSession } from "@/server/lib/auth";

export async function POST() {
  await clearPosSession();
  await clearAdminSession();
  return apiSuccess({ ok: true });
}
