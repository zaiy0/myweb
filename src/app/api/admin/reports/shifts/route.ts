import { getAdminSession } from "@/lib/adminAuth";
import { handleV1Error } from "@/lib/apiResponse";
import { getAdminShiftsReport } from "@/services/adminService";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  try {
    const session = await getAdminSession();
    const url = new URL(request.url);
    const report = getAdminShiftsReport(
      session,
      url.searchParams.get("range"),
      url.searchParams.get("from"),
      url.searchParams.get("to"),
    );
    return NextResponse.json(report);
  } catch (error) {
    return handleV1Error(error);
  }
}
