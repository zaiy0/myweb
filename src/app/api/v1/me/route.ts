import { apiErrorResponse } from "@/lib/apiResponse";
import { getPosSession } from "@/lib/googleAuth";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getPosSession();
  if (!session) {
    return apiErrorResponse("unauthorized", "Belum login.", 401);
  }
  return NextResponse.json(session);
}
