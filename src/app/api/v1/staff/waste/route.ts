import { handleV1Error } from "@/lib/apiResponse";
import { getPosSession } from "@/lib/googleAuth";
import { reportPosWaste } from "@/services/posShiftService";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const session = await getPosSession();
    const body = await request.json();
    const waste = reportPosWaste(session, body);
    return NextResponse.json({ waste }, { status: 201 });
  } catch (error) {
    return handleV1Error(error);
  }
}
