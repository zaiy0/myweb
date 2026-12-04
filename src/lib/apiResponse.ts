import { randomUUID } from "node:crypto";
import type { ApiError, ApiErrorCode } from "@/types/api";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class ApiException extends Error {
  constructor(
    public readonly code: ApiErrorCode,
    message: string,
    public readonly status: number = 400,
    public readonly details?: { field?: string; issue?: string }[],
  ) {
    super(message);
    this.name = "ApiException";
  }
}

export function apiErrorResponse(
  code: ApiErrorCode,
  message: string,
  status: number,
  details?: { field?: string; issue?: string }[],
): NextResponse<ApiError> {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details?.length ? { details } : {}),
        request_id: `req_${randomUUID().slice(0, 8)}`,
      },
    },
    { status },
  );
}

export function handleV1Error(error: unknown): NextResponse<ApiError> {
  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({
      field: issue.path.join(".") || "body",
      issue: issue.message,
    }));
    return apiErrorResponse("validation_failed", "Data tidak valid", 400, details);
  }
  if (error instanceof ApiException) {
    return apiErrorResponse(error.code, error.message, error.status, error.details);
  }
  console.error(error);
  return apiErrorResponse("conflict", "Terjadi kesalahan di server. Coba lagi.", 500);
}
