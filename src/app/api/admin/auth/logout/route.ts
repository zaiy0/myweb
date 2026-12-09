import { apiSuccess } from "@/server/lib/apiResponse";
import { clearAdminSession } from "@/server/lib/auth";

export async function POST() {
  await clearAdminSession();
  return apiSuccess({ ok: true });
}
