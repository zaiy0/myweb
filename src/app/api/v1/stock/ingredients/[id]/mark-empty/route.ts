import { handleV1Error } from "@/lib/apiResponse";
import { getPosSession } from "@/lib/googleAuth";
import { markIngredientEmpty } from "@/services/posService";
import { NextResponse } from "next/server";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getPosSession();
    const { id } = await context.params;
    const updated = markIngredientEmpty(session, id);
    return NextResponse.json(updated);
  } catch (error) {
    return handleV1Error(error);
  }
}
