import { getAdminSession } from "@/lib/adminAuth";
import { handleV1Error } from "@/lib/apiResponse";
import { adjustAdminIngredient } from "@/services/adminService";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    const body = await request.json();
    const result = adjustAdminIngredient(session, body);
    return NextResponse.json(result);
  } catch (error) {
    return handleV1Error(error);
  }
}
