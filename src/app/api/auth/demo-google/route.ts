import { apiErrorResponse, handleV1Error } from "@/lib/apiResponse";
import {
  isGoogleOAuthConfigured,
  ROLE_PERMISSIONS,
  setPosSession,
  type PosRole,
} from "@/lib/googleAuth";
import { NextResponse } from "next/server";
import { z } from "zod";

const demoSchema = z.object({
  role: z.enum(["kasir", "barista"]),
  name: z.string().trim().min(1).max(60).optional(),
  email: z.string().email().optional(),
});

const DEFAULTS: Record<PosRole, { name: string; email: string }> = {
  kasir: { name: "Rina (Kasir)", email: "rina.kasir@kopikami.local" },
  barista: { name: "Dimas (Barista)", email: "dimas.barista@kopikami.local" },
};

/**
 * Fallback login demo lokal.
 * Diblokir total di production atau ketika Google OAuth sudah dikonfigurasi.
 */
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production" || isGoogleOAuthConfigured()) {
    return apiErrorResponse(
      "forbidden",
      "Login demo dinonaktifkan. Gunakan Google OAuth.",
      403,
    );
  }

  try {
    const body = demoSchema.parse(await request.json());
    const preset = DEFAULTS[body.role];
    const session = {
      employee_id: `demo-${body.role}`,
      full_name: body.name || preset.name,
      email: body.email || preset.email,
      role: body.role,
      permissions: ROLE_PERMISSIONS[body.role],
      logged_in_at: new Date().toISOString(),
    };
    await setPosSession(session);
    return NextResponse.json(session);
  } catch (error) {
    return handleV1Error(error);
  }
}
