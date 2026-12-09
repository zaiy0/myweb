import type { components, operations, paths } from "./openapi.generated";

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

export interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
}

export interface ApiErrorEnvelope {
  success: false;
  error: ApiError["error"];
}

export type ApiEnvelope<T> = ApiSuccessEnvelope<T> | ApiErrorEnvelope;
