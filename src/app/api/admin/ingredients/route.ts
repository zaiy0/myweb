import { getAdminSession } from "@/lib/adminAuth";
import { ApiException, handleV1Error } from "@/lib/apiResponse";
import {
  createAdminIngredient,
  listAdminInventory,
  updateAdminIngredient,
} from "@/services/adminService";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const session = await getAdminSession();
    return NextResponse.json(listAdminInventory(session));
  } catch (error) {
    return handleV1Error(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    const body = await request.json();
    const ingredient = createAdminIngredient(session, body);
    return NextResponse.json({ ingredient }, { status: 201 });
  } catch (error) {
    return handleV1Error(error);
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getAdminSession();
    const body = (await request.json()) as { id?: string };
    if (!body.id) {
      throw new ApiException("validation_failed", "ID bahan wajib diisi.", 400);
    }
    const result = updateAdminIngredient(session, body.id, body);
    return NextResponse.json(result);
  } catch (error) {
    return handleV1Error(error);
  }
}
