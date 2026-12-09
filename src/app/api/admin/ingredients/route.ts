import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getAdminSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import {
  createAdminIngredient,
  listAdminInventory,
  updateAdminIngredient,
} from "@/server/services/web-admin/adminService";

export async function GET(request: Request) {
  try {
    await hydrateFromDatabase();
    return apiSuccess(listAdminInventory(await getAdminSession(request)));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await hydrateFromDatabase();
    const ingredient = createAdminIngredient(
      await getAdminSession(request),
      await request.json(),
    );
    return apiSuccess({ ingredient }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    await hydrateFromDatabase();
    const body = (await request.json()) as { id?: string };
    return apiSuccess(
      await updateAdminIngredient(
        await getAdminSession(request),
        body.id ?? "",
        body,
      ),
    );
  } catch (error) {
    return handleApiError(error);
  }
}
