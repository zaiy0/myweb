import { handleV1Error } from "@/lib/apiResponse";
import { getPosSession } from "@/lib/googleAuth";
import { adjustIngredientStock } from "@/services/posService";
import { NextResponse } from "next/server";
import { z } from "zod";

const adjustSchema = z.object({
  quantity: z.number().min(0),
  note: z.string().trim().max(60).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const session = await getPosSession();
    const { id } = await context.params;
    const { quantity, note } = adjustSchema.parse(await request.json());
    const updated = adjustIngredientStock(session, id, quantity, note);
    return NextResponse.json(updated);
  } catch (error) {
    return handleV1Error(error);
  }
}
