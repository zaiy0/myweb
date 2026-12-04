import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "barista_session";

function expectedToken(): string | null {
  const pin = process.env.BARISTA_PIN;
  if (!pin) return null;
  return createHmac("sha256", pin).update("barista").digest("hex");
}

export function isPinValid(pin: string): boolean {
  const configured = process.env.BARISTA_PIN;
  return Boolean(configured) && pin === configured;
}

export async function startBaristaSession(): Promise<void> {
  const token = expectedToken();
  if (!token) return;
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function endBaristaSession(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}

export async function isBaristaAuthenticated(): Promise<boolean> {
  const expected = expectedToken();
  const actual = (await cookies()).get(COOKIE_NAME)?.value;
  if (!expected || !actual) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(actual);
  return a.length === b.length && timingSafeEqual(a, b);
}
