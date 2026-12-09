import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getPosSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { adjustIngredientStock } from "@/server/services/web-pos/posStockService";
import { z } from "zod";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    await hydrateFromDatabase();
    const { id } = await context.params;
    const body = z
      .object({
        quantity: z.number().min(0, "Stok minimal 0."),
        note: z.string().trim().max(160).optional(),
      })
      .parse(await request.json());
    return apiSuccess(
      await adjustIngredientStock(
        await getPosSession(request),
        id,
        body.quantity,
        body.note ?? "",
      ),
    );
  } catch (error) {
    return handleApiError(error);
  }
}
