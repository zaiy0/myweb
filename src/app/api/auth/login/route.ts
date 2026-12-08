import { verifySecret } from "@/lib/adminAuth";
import { ApiException, handleV1Error } from "@/lib/apiResponse";
import {
  ROLE_PERMISSIONS,
  setPosSession,
  type PosRole,
} from "@/lib/googleAuth";
import { getAdminStore } from "@/services/adminStore";
import { NextResponse } from "next/server";
import { z } from "zod";

const PosLoginSchema = z.object({
  email: z.string().email("Email tidak valid"),
  password: z.string().min(1, "Password wajib diisi"),
});

function resolvePosRole(email: string, staffRole: string): PosRole {
  const normalized = email.trim().toLowerCase();
  const kasirList = (process.env.POS_KASIR_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const baristaList = (process.env.POS_BARISTA_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (kasirList.includes(normalized)) return "kasir";
  if (baristaList.includes(normalized)) return "barista";

  if (
    staffRole === "owner" ||
    staffRole === "head_barista" ||
    normalized === "rina@kopikami.id"
  ) {
    return "kasir";
  }
  return "barista";
}

export async function POST(request: Request) {
  try {
    const { email, password } = PosLoginSchema.parse(await request.json());
    const normalized = email.trim().toLowerCase();
    const user = getAdminStore().users.find(
      (u) => u.email.toLowerCase() === normalized,
    );

    if (!user || !verifySecret(password, user.password_hash)) {
      throw new ApiException("unauthorized", "Email atau password salah.", 401);
    }
    if (!user.is_active) {
      throw new ApiException("forbidden", "Akun nonaktif. Hubungi Owner.", 403);
    }

    const role = resolvePosRole(user.email, user.role);
    const session = {
      employee_id: user.id,
      full_name: user.name,
      email: user.email,
      role,
      permissions: ROLE_PERMISSIONS[role],
      logged_in_at: new Date().toISOString(),
    };
    await setPosSession(session);
    return NextResponse.json(session);
  } catch (error) {
    return handleV1Error(error);
  }
}
