import { getAdminSession } from "@/lib/adminAuth";
import { handleV1Error } from "@/lib/apiResponse";
import {
  createAdminUser,
  listAdminUsers,
  updateAdminUser,
} from "@/services/adminService";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const session = await getAdminSession();
    return NextResponse.json({ users: listAdminUsers(session) });
  } catch (error) {
    return handleV1Error(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getAdminSession();
    const body = await request.json();
    const user = createAdminUser(session, body);
    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    return handleV1Error(error);
  }
}

export async function PUT(request: Request) {
  try {
    const session = await getAdminSession();
    const body = await request.json();
    const user = updateAdminUser(session, body);
    return NextResponse.json({ user });
  } catch (error) {
    return handleV1Error(error);
  }
}
