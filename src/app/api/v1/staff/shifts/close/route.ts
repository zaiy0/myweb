import { handleV1Error } from "@/lib/apiResponse";
import { getPosSession } from "@/lib/googleAuth";
import { closePosShift } from "@/services/posShiftService";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const session = await getPosSession();
    const body = await request.json();
    const result = closePosShift(session, body);
    return NextResponse.json(result);
  } catch (error) {
    return handleV1Error(error);
  }
}
