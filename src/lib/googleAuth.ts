import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { StaffRole } from "@/types/api";
import { cookies } from "next/headers";

export type PosRole = Extract<StaffRole, "kasir" | "barista">;

export interface PosSession {
  employee_id: string;
  full_name: string;
  email: string;
  picture?: string;
  role: PosRole;
  permissions: string[];
  logged_in_at: string;
}

const SESSION_COOKIE = "kopi_kami_pos_session";
const STATE_COOKIE = "kopi_kami_oauth_state";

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
  return (
    process.env.AUTH_SECRET ??
    process.env.GOOGLE_CLIENT_SECRET ??
    "kopi-kami-dev-secret-change-in-prod"
  );
}

function sign(payload: string): string {
  return createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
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
  const expected = sign(payload);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    return JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as PosSession;
  } catch {
    return null;
  }
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
  );
}

export function resolveRoleForEmail(
  email: string,
  requestedRole: PosRole,
): PosRole {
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
  return requestedRole;
}

export async function createOAuthState(role: PosRole): Promise<string> {
  const nonce = randomBytes(16).toString("base64url");
  const value = `${nonce}:${role}`;
  (await cookies()).set(STATE_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 10,
  });
  return value;
}

export async function consumeOAuthState(
  returnedState: string | null,
): Promise<PosRole | null> {
  const store = await cookies();
  const saved = store.get(STATE_COOKIE)?.value;
  store.delete(STATE_COOKIE);
  if (!saved || !returnedState || saved !== returnedState) return null;
  const role = saved.split(":")[1];
  return role === "barista" ? "barista" : "kasir";
}

export async function setPosSession(session: PosSession): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, encodeSession(session), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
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
