import { apiErrorResponse } from "@/lib/apiResponse";
import { NextResponse } from "next/server";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") ?? "local";
}

/**
 * Rate limiter sliding-window sederhana per IP & namespace.
 * Mengembalikan NextResponse 429 sesuai kontrak OpenAPI bila batas terlewati.
 */
export function checkRateLimit(
  request: Request,
  namespace: string,
  limit: number,
  windowMs: number,
): NextResponse | null {
  const now = Date.now();
  const key = `${namespace}:${getClientIp(request)}`;
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }

  existing.count += 1;
  if (existing.count <= limit) return null;

  const retryAfter = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
  const res = apiErrorResponse(
    "rate_limited",
    "Terlalu banyak permintaan. Coba lagi sebentar.",
    429,
  );
  res.headers.set("Retry-After", String(retryAfter));
  return res;
}

export function resetRateLimitsForTest(): void {
  buckets.clear();
}
