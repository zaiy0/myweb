import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getAdminSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import {
  createAdminPromo,
  listAdminPromos,
  updateAdminPromo,
} from "@/server/services/web-admin/adminService";

export async function GET(request: Request) {
  try {
    await hydrateFromDatabase();
    return apiSuccess(listAdminPromos(await getAdminSession(request)));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await hydrateFromDatabase();
    const promo = createAdminPromo(
      await getAdminSession(request),
      await request.json(),
    );
    return apiSuccess({ promo }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    await hydrateFromDatabase();
    const promo = updateAdminPromo(
      await getAdminSession(request),
      await request.json(),
    );
    return apiSuccess({ promo });
  } catch (error) {
    return handleApiError(error);
  }
}
