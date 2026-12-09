export interface ApiEnvelopeLike<T> {
  success?: boolean;
  data?: T;
  error?: { code?: string; message?: string };
}

/**
 * Membuka respons format seragam `{ success: true, data }` dari apps/api.
 * Tetap aman jika payload sudah berupa objek mentah.
 */
export function unwrapApiData<T>(payload: unknown): T {
  if (
    payload &&
    typeof payload === "object" &&
    "success" in payload &&
    (payload as ApiEnvelopeLike<T>).success === true &&
    "data" in payload
  ) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

export function extractApiErrorMessage(
  payload: unknown,
  fallback = "Permintaan gagal. Coba lagi.",
): string {
  if (payload && typeof payload === "object" && "error" in payload) {
    const err = (payload as ApiEnvelopeLike<unknown>).error;
    if (err?.message) return err.message;
  }
  return fallback;
}

export async function apiFetch<T>(
  input: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(input, {
    credentials: "include",
    ...init,
  });
  const json = (await res.json().catch(() => null)) as unknown;
  if (!res.ok) {
    throw new Error(extractApiErrorMessage(json));
  }
  return unwrapApiData<T>(json);
}
