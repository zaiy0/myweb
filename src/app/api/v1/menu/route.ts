import { handleV1Error } from "@/lib/apiResponse";
import { getV1Menu } from "@/services/v1MenuService";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const menu = await getV1Menu();
    return NextResponse.json(menu, {
      headers: { "Cache-Control": "public, max-age=15" },
    });
  } catch (error) {
    return handleV1Error(error);
  }
}
