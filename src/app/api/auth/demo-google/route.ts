import { env } from "@/server/config/env";
import { apiError, apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import {
  isAdminOAuthRole,
  isGoogleOAuthConfigured,
  ROLE_PERMISSIONS,
  setAdminSession,
  setPosSession,
  type OAuthRole,
} from "@/server/lib/auth";
import { checkRateLimit } from "@/server/middleware/rateLimit";
import { z } from "zod";

const demoSchema = z.object({
  role: z.enum(["kasir", "barista", "owner", "head_barista"]),
  name: z.string().trim().min(1).max(60).optional(),
  email: z.string().email().optional(),
});

const DEFAULTS: Record<OAuthRole, { name: string; email: string }> = {
  kasir: { name: "Rina (Kasir)", email: "rina.kasir@kopikami.local" },
  barista: { name: "Dimas (Barista)", email: "dimas.barista@kopikami.local" },
  owner: { name: "Budi Hartono", email: "owner@kopikami.id" },
  head_barista: { name: "Tika Wulandari", email: "head@kopikami.id" },
};

export async function POST(request: Request) {
  if (env.isProduction || isGoogleOAuthConfigured()) {
    return apiError(
      "forbidden",
      "Login demo dinonaktifkan. Gunakan Google OAuth.",
      403,
    );
  }
  const limited = checkRateLimit(request, "demo-login", 20, 60_000);
  if (limited) return limited;

  try {
    const body = demoSchema.parse(await request.json());
    const defaults = DEFAULTS[body.role];
    const name = body.name ?? defaults.name;
    const email = body.email ?? defaults.email;

    if (isAdminOAuthRole(body.role)) {
      const session = {
        user_id: `demo_${body.role}`,
        name,
        email,
        role: body.role,
        logged_in_at: new Date().toISOString(),
      };
      await setAdminSession(session);
      return apiSuccess({ ok: true, user: session });
    }

    const session = {
      employee_id: `demo_${body.role}`,
      full_name: name,
      email,
      role: body.role,
      permissions: ROLE_PERMISSIONS[body.role],
      logged_in_at: new Date().toISOString(),
    };
    await setPosSession(session);
    return apiSuccess({ ok: true, user: session });
  } catch (error) {
    return handleApiError(error);
  }
}
