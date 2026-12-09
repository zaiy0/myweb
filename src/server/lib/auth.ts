import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import type { AdminRole, AdminSession, PosRole, PosSession } from "@/types/api";
import { cookies } from "next/headers";
import { env } from "../config/env";

export type { AdminRole, AdminSession, PosRole, PosSession };
export type AdminOAuthRole = Extract<AdminRole, "owner" | "head_barista">;
export type OAuthRole = PosRole | AdminOAuthRole;

export const POS_SESSION_COOKIE = "kopi_kami_pos_session";
export const ADMIN_SESSION_COOKIE = "kopi_kami_admin_session";
export const OAUTH_STATE_COOKIE = "kopi_kami_oauth_state";
const SESSION_TTL_SECONDS = 60 * 60 * 12;

export const ROLE_PERMISSIONS: Record<PosRole, string[]> = {
  kasir: [
    "pos.order.view_money",
    "pos.order.walkin",
    "pos.pay.confirm",
    "pos.order.cancel",
    "pos.receipt",
    "stock.view",
  ],
  barista: [
    "pos.order.start",
    "pos.order.complete",
    "stock.view",
    "stock.edit",
  ],
};

function sign(payload: string): string {
  return createHmac("sha256", env.authSecret)
    .update(payload)
    .digest("base64url");
}

export function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export function hashSecret(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plain, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifySecret(plain: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const derivedHex = scryptSync(plain, salt, 32).toString("hex");
  return safeCompare(derivedHex, expectedHex);
}

function encodeToken<T extends { exp: number }>(data: T): string {
  const payload = Buffer.from(JSON.stringify(data), "utf8").toString(
    "base64url",
  );
  return `${payload}.${sign(payload)}`;
}

function decodeToken<T extends { exp: number }>(token: string): T | null {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  if (!safeCompare(signature, sign(payload))) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as T;
    if (typeof parsed.exp !== "number" || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function isAdminOAuthRole(role: string): role is AdminOAuthRole {
  return role === "owner" || role === "head_barista";
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(env.googleClientId && env.googleClientSecret);
}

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
  if (hasWhitelist || env.isProduction) return null;
  return requestedRole;
}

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
  if (hasWhitelist || env.isProduction) return null;
  return requestedRole;
}

function cookieOptions(maxAge = SESSION_TTL_SECONDS) {
  return {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

export async function createOAuthState(role: OAuthRole): Promise<string> {
  const nonce = randomBytes(16).toString("base64url");
  const value = `${nonce}:${role}`;
  (await cookies()).set(OAUTH_STATE_COOKIE, value, cookieOptions(60 * 10));
  return value;
}

export async function consumeOAuthState(
  returnedState: string | null,
): Promise<OAuthRole | null> {
  const store = await cookies();
  const saved = store.get(OAUTH_STATE_COOKIE)?.value;
  store.delete(OAUTH_STATE_COOKIE);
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

export async function setPosSession(session: Omit<PosSession, "exp">) {
  const withExp: PosSession = {
    ...session,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  };
  (await cookies()).set(
    POS_SESSION_COOKIE,
    encodeToken(withExp),
    cookieOptions(),
  );
}

export async function clearPosSession() {
  (await cookies()).delete(POS_SESSION_COOKIE);
}

export async function getPosSession(request?: Request): Promise<PosSession | null> {
  const bearer = request?.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "");
  const token = bearer || (await cookies()).get(POS_SESSION_COOKIE)?.value;
  return token ? decodeToken<PosSession>(token) : null;
}

export function hasPermission(
  session: PosSession | null,
  permission: string,
): boolean {
  return Boolean(session?.permissions.includes(permission));
}

export async function setAdminSession(session: Omit<AdminSession, "exp">) {
  const withExp: AdminSession = {
    ...session,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  };
  (await cookies()).set(
    ADMIN_SESSION_COOKIE,
    encodeToken(withExp),
    cookieOptions(),
  );
}

export async function clearAdminSession() {
  (await cookies()).delete(ADMIN_SESSION_COOKIE);
}

export async function getAdminSession(
  request?: Request,
): Promise<AdminSession | null> {
  const bearer = request?.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "");
  const token = bearer || (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  return token ? decodeToken<AdminSession>(token) : null;
}

export function canAccessAdmin(session: AdminSession | null): boolean {
  return Boolean(
    session && (session.role === "owner" || session.role === "head_barista"),
  );
}

export function isOwnerSession(session: AdminSession | null): boolean {
  return Boolean(session && session.role === "owner");
}
