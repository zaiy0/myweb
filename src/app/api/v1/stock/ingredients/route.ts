import { handleV1Error } from "@/lib/apiResponse";
import { getPosSession } from "@/lib/googleAuth";
import {
  createIngredientSchema,
  createNewIngredient,
  getStockSnapshot,
} from "@/services/posService";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getPosSession();
    return NextResponse.json(getStockSnapshot(session));
  } catch (error) {
    return handleV1Error(error);
  }
}

export async function POST(request: Request) {
  try {
    const session = await getPosSession();
    const input = createIngredientSchema.parse(await request.json());
    const created = createNewIngredient(session, input);
    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    return handleV1Error(error);
  }
}
