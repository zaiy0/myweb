import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { checkRateLimit } from "@/server/middleware/rateLimit";
import { validateV1Promo } from "@/server/services/web-pembeli/customerMenuService";
import { z } from "zod";

export async function POST(request: Request) {
  const limited = checkRateLimit(request, "promo-validate", 30, 60_000);
  if (limited) return limited;
  try {
    const body = z
      .object({ code: z.string(), subtotal: z.number().min(0) })
      .parse(await request.json());
    return apiSuccess(await validateV1Promo(body.code, body.subtotal));
  } catch (error) {
    return handleApiError(error);
  }
}
