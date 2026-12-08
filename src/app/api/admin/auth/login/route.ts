import { setAdminSession } from "@/lib/adminAuth";
import { handleV1Error } from "@/lib/apiResponse";
import { authenticateAdmin } from "@/services/adminService";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const session = authenticateAdmin(body);
    await setAdminSession(session);
    return NextResponse.json({ user: session });
  } catch (error) {
    return handleV1Error(error);
  }
}
