import { apiError } from "../lib/apiResponse";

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

export function isRateLimited(
  request: Request,
  namespace: string,
  limit: number,
  windowMs: number,
): { limited: boolean; retryAfterSec: number } {
  const key = `${namespace}:${getClientIp(request)}`;
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { limited: false, retryAfterSec: 0 };
  }

  if (current.count >= limit) {
    return {
      limited: true,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return { limited: false, retryAfterSec: 0 };
}

export function checkRateLimit(
  request: Request,
  namespace: string,
  limit: number,
  windowMs: number,
) {
  const { limited, retryAfterSec } = isRateLimited(
    request,
    namespace,
    limit,
    windowMs,
  );
  if (!limited) return null;
  const res = apiError(
    "rate_limited",
    `Terlalu banyak permintaan. Coba lagi dalam ${retryAfterSec} detik.`,
    429,
  );
  res.headers.set("Retry-After", String(retryAfterSec));
  return res;
}

export function resetRateLimitsForTest() {
  buckets.clear();
}
