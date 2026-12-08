import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { AdminRole } from "@/lib/adminAuth";
import type { StaffRole } from "@/types/api";
import { cookies } from "next/headers";

export type PosRole = Extract<StaffRole, "kasir" | "barista">;
export type AdminOAuthRole = Extract<AdminRole, "owner" | "head_barista">;
export type OAuthRole = PosRole | AdminOAuthRole;

export function isAdminOAuthRole(role: string): role is AdminOAuthRole {
  return role === "owner" || role === "head_barista";
}

export interface PosSession {
  employee_id: string;
  full_name: string;
  email: string;
  picture?: string;
  role: PosRole;
  permissions: string[];
  logged_in_at: string;
  exp: number;
}

const SESSION_COOKIE = "kopi_kami_pos_session";
const STATE_COOKIE = "kopi_kami_oauth_state";
const SESSION_TTL_SECONDS = 60 * 60 * 12;

export const ROLE_PERMISSIONS: Record<PosRole, string[]> = {
  kasir: [
    "pos.order.view_money",
    "pos.order.walkin",
    "pos.pay.confirm",
    "pos.order.cancel",
    "pos.order.complete",
    "pos.receipt",
    "stock.view",
  ],
  barista: [
    "pos.order.start",
    "pos.order.ready",
    "stock.view",
    "stock.edit",
  ],
};

function getSessionSecret(): string {
  const secret = process.env.AUTH_SECRET ?? process.env.GOOGLE_CLIENT_SECRET;
  if (process.env.NODE_ENV === "production") {
    if (!secret || secret.length < 32) {
      throw new Error("AUTH_SECRET wajib diisi minimal 32 karakter di production.");
    }
    return secret;
  }
  return secret || "kopi-kami-dev-secret-local-only";
}

function sign(payload: string): string {
  return createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
}

export function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

function encodeSession(session: PosSession): string {
  const payload = Buffer.from(JSON.stringify(session), "utf8").toString(
    "base64url",
  );
  return `${payload}.${sign(payload)}`;
}

function decodeSession(token: string): PosSession | null {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  if (!safeCompare(signature, sign(payload))) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as PosSession;
    if (typeof parsed.exp !== "number" || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
  );
}

/**
 * Menentukan peran berdasarkan whitelist email.
 * Jika whitelist diatur (atau di production), email yang tidak terdaftar ditolak (null).
 */
export function resolveRoleForEmail(
  email: string,
  requestedRole: PosRole,
): PosRole | null {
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

  const hasWhitelist = kasirList.length > 0 || baristaList.length > 0;
  if (hasWhitelist || process.env.NODE_ENV === "production") {
    return null;
  }
  return requestedRole;
}

/**
 * Menentukan peran Admin (Owner / Head Barista) berdasarkan whitelist email.
 * Jika ADMIN_OWNER_EMAILS / ADMIN_HEAD_BARISTA_EMAILS diatur (atau di production),
 * email yang tidak terdaftar ditolak (null).
 */
export function resolveAdminRoleForEmail(
  email: string,
  requestedRole: AdminOAuthRole,
): AdminOAuthRole | null {
  const normalized = email.trim().toLowerCase();
  const ownerList = (process.env.ADMIN_OWNER_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const headList = (process.env.ADMIN_HEAD_BARISTA_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (ownerList.includes(normalized)) return "owner";
  if (headList.includes(normalized)) return "head_barista";

  const hasWhitelist = ownerList.length > 0 || headList.length > 0;
  if (hasWhitelist || process.env.NODE_ENV === "production") {
    return null;
  }
  return requestedRole;
}

export async function createOAuthState(role: OAuthRole): Promise<string> {
  const nonce = randomBytes(16).toString("base64url");
  const value = `${nonce}:${role}`;
  (await cookies()).set(STATE_COOKIE, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 10,
  });
  return value;
}

export async function consumeOAuthState(
  returnedState: string | null,
): Promise<OAuthRole | null> {
  const store = await cookies();
  const saved = store.get(STATE_COOKIE)?.value;
  store.delete(STATE_COOKIE);
  if (!saved || !returnedState || !safeCompare(saved, returnedState)) {
    return null;
  }
  const role = saved.split(":")[1];
  if (
    role === "barista" ||
    role === "kasir" ||
    role === "owner" ||
    role === "head_barista"
  ) {
    return role;
  }
  return null;
}

export async function setPosSession(
  session: Omit<PosSession, "exp">,
): Promise<void> {
  const withExp: PosSession = {
    ...session,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  };
  (await cookies()).set(SESSION_COOKIE, encodeSession(withExp), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearPosSession(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function getPosSession(): Promise<PosSession | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? decodeSession(token) : null;
}

export function hasPermission(
  session: PosSession | null,
  permission: string,
): boolean {
  return Boolean(session?.permissions.includes(permission));
}
