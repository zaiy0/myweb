import { handleV1Error } from "@/lib/apiResponse";
import { getPosSession } from "@/lib/googleAuth";
import { openPosShift } from "@/services/posShiftService";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const session = await getPosSession();
    const body = await request.json();
    const shift = openPosShift(session, body);
    return NextResponse.json({ shift }, { status: 201 });
  } catch (error) {
    return handleV1Error(error);
  }
}
