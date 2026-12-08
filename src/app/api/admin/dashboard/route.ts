import { getAdminSession } from "@/lib/adminAuth";
import { handleV1Error } from "@/lib/apiResponse";
import { getAdminDashboard } from "@/services/adminService";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const session = await getAdminSession();
    return NextResponse.json(getAdminDashboard(session));
  } catch (error) {
    return handleV1Error(error);
  }
}
