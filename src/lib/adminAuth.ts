import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { cookies } from "next/headers";

export type AdminRole = "owner" | "head_barista" | "barista";

export interface AdminSession {
  user_id: string;
  name: string;
  email: string;
  role: AdminRole;
  logged_in_at: string;
  exp: number;
}

const ADMIN_SESSION_COOKIE = "kopi_kami_admin_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12;

function getSecret(): string {
  const secret = process.env.AUTH_SECRET ?? process.env.GOOGLE_CLIENT_SECRET;
  if (process.env.NODE_ENV === "production") {
    if (!secret || secret.length < 32) {
      throw new Error(
        "AUTH_SECRET wajib diisi minimal 32 karakter di production.",
      );
    }
    return secret;
  }
  return secret || "kopi-kami-dev-secret-local-only";
}

function sign(payload: string): string {
  return createHmac("sha256", getSecret())
    .update(payload)
    .digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

/** Hash password atau PIN 6 digit dengan scrypt + salt acak */
export function hashSecret(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plain, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifySecret(plain: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(":");
  if (!salt || !expectedHex) return false;
  const derivedHex = scryptSync(plain, salt, 32).toString("hex");
  return safeEqual(derivedHex, expectedHex);
}

function encodeSession(session: AdminSession): string {
  const payload = Buffer.from(JSON.stringify(session), "utf8").toString(
    "base64url",
  );
  return `${payload}.${sign(payload)}`;
}

function decodeSession(token: string): AdminSession | null {
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return null;
  if (!safeEqual(signature, sign(payload))) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as AdminSession;
    if (typeof parsed.exp !== "number" || parsed.exp <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function setAdminSession(
  session: Omit<AdminSession, "exp">,
): Promise<void> {
  const withExp: AdminSession = {
    ...session,
    exp: Date.now() + SESSION_TTL_SECONDS * 1000,
  };
  (await cookies()).set(ADMIN_SESSION_COOKIE, encodeSession(withExp), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearAdminSession(): Promise<void> {
  (await cookies()).delete(ADMIN_SESSION_COOKIE);
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const token = (await cookies()).get(ADMIN_SESSION_COOKIE)?.value;
  return token ? decodeSession(token) : null;
}

export function canAccessAdmin(session: AdminSession | null): boolean {
  return Boolean(
    session && (session.role === "owner" || session.role === "head_barista"),
  );
}

export function isOwnerSession(session: AdminSession | null): boolean {
  return Boolean(session && session.role === "owner");
}
