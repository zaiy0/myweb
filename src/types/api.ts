import type { components, operations, paths } from "@/types/openapi.generated";

/**
 * Alias tipe dari kontrak OpenAPI (kopi-sela-openapi.yaml).
 * Jangan edit `openapi.generated.ts` secara manual — jalankan `npm run api:types`.
 */
export type ApiPaths = paths;
export type ApiOperations = operations;
export type ApiSchemas = components["schemas"];

export type ApiError = ApiSchemas["Error"];
export type ApiErrorCode = ApiSchemas["ErrorCode"];
export type Money = ApiSchemas["Money"];
export type StaffRole = ApiSchemas["Role"];
export type ApiOrderStatus = ApiSchemas["OrderStatus"];
export type ApiOrderType = ApiSchemas["OrderType"];
export type ApiPaymentMethod = ApiSchemas["PaymentMethod"];
