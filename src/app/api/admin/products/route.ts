import { getAdminSession } from "@/lib/adminAuth";
import { ApiException, handleV1Error } from "@/lib/apiResponse";
import {
  createAdminProduct,
  listAdminProducts,
  softDeleteAdminProduct,
  updateAdminProduct,
} from "@/services/adminService";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const session = await getAdminSession();
    return NextResponse.json(listAdminProducts(session));
  } catch (error) {
    return handleV1Error(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    const body = await request.json();
    const created = createAdminProduct(session, body);
    return NextResponse.json({ product: created }, { status: 201 });
  } catch (error) {
    return handleV1Error(error);
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getAdminSession();
    const body = (await request.json()) as { id?: string };
    if (!body.id) {
      throw new ApiException("validation_failed", "ID menu wajib diisi.", 400);
    }
    const updated = updateAdminProduct(session, body.id, body);
    return NextResponse.json({ product: updated });
  } catch (error) {
    return handleV1Error(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getAdminSession();
    const url = new URL(request.url);
    let id = url.searchParams.get("id");
    if (!id) {
      try {
        const body = (await request.json()) as { id?: string };
        id = body.id ?? null;
      } catch {
        id = null;
      }
    }
    if (!id) {
      throw new ApiException("validation_failed", "ID menu wajib diisi.", 400);
    }
    const deleted = softDeleteAdminProduct(session, id);
    return NextResponse.json(deleted);
  } catch (error) {
    return handleV1Error(error);
  }
}
