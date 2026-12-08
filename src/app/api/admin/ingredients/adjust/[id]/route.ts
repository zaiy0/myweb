import { getAdminSession } from "@/lib/adminAuth";
import { handleV1Error } from "@/lib/apiResponse";
import { reviewAdminWaste } from "@/services/adminService";
import { NextResponse } from "next/server";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getAdminSession();
    const { id } = await context.params;
    const body = await request.json();
    const updated = reviewAdminWaste(session, id, body);
    return NextResponse.json({ waste: updated });
  } catch (error) {
    return handleV1Error(error);
  }
}
