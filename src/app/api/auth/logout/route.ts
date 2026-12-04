import { clearPosSession } from "@/lib/googleAuth";
import { NextResponse } from "next/server";

export async function POST() {
  await clearPosSession();
  return new NextResponse(null, { status: 204 });
}
