import { randomUUID } from "node:crypto";
import type { ApiErrorCode, ApiErrorEnvelope, ApiSuccessEnvelope } from "@/types/api";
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

export function apiSuccess<T>(data: T, status = 200) {
  const body: ApiSuccessEnvelope<T> = { success: true, data };
  return NextResponse.json(body, { status });
}

export function apiError(
  code: ApiErrorCode,
  message: string,
  status: number,
  details?: { field?: string; issue?: string }[],
) {
  const body: ApiErrorEnvelope = {
    success: false,
    error: {
      code,
      message,
      ...(details?.length ? { details } : {}),
      request_id: `req_${randomUUID().slice(0, 8)}`,
    },
  };
  return NextResponse.json(body, { status });
}

export function handleApiError(error: unknown) {
  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({
      field: issue.path.join(".") || "body",
      issue: issue.message,
    }));
    return apiError("validation_failed", "Data tidak valid", 400, details);
  }
  if (error instanceof ApiException) {
    return apiError(error.code, error.message, error.status, error.details);
  }
  console.error(error);
  return apiError("conflict", "Terjadi kesalahan di server. Coba lagi.", 500);
}
