import { DomainError } from "@/lib/errors";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof ZodError) {
    const message = error.issues[0]?.message ?? "Data tidak valid.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
  if (error instanceof DomainError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  console.error(error);
  return NextResponse.json(
    { error: "Terjadi kesalahan. Coba lagi sebentar." },
    { status: 500 },
  );
}
