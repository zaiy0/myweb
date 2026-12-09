import { apiError, apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { ROLE_PERMISSIONS, safeCompare, setPosSession } from "@/server/lib/auth";
import { checkRateLimit } from "@/server/middleware/rateLimit";
import { z } from "zod";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "barista-pin", 10, 60_000);
  if (limited) return limited;
  try {
    const { pin } = z.object({ pin: z.string().min(1) }).parse(await request.json());
    const expected = process.env.BARISTA_PIN ?? "1234";
    if (!safeCompare(pin, expected)) {
      return apiError("unauthorized", "PIN salah.", 401);
    }
    const session = {
      employee_id: "barista_pin",
      full_name: "Barista",
      email: "barista@kopikami.local",
      role: "barista" as const,
      permissions: ROLE_PERMISSIONS.barista,
      logged_in_at: new Date().toISOString(),
    };
    await setPosSession(session);
    return apiSuccess({ ok: true, user: session });
  } catch (error) {
    return handleApiError(error);
  }
}
