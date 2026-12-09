import { handleV1Error } from "@/lib/apiResponse";
import { getPosSession } from "@/lib/googleAuth";
import { getActivePosShift } from "@/services/posShiftService";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const session = await getPosSession();
    return NextResponse.json({ shift: getActivePosShift(session) });
  } catch (error) {
    return handleV1Error(error);
  }
}
