const STORAGE_KEY = "kopi-sela-orders";
const MAX_STORED = 20;

export function getStoredOrderCodes(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((code): code is string => typeof code === "string")
      : [];
  } catch {
    return [];
  }
}

export function saveOrderCode(code: string): void {
  const codes = [code, ...getStoredOrderCodes().filter((c) => c !== code)];
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(codes.slice(0, MAX_STORED)),
  );
}
