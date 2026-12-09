import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getAdminSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import {
  createAdminProduct,
  listAdminProducts,
  softDeleteAdminProduct,
  updateAdminProduct,
} from "@/server/services/web-admin/adminService";

export async function GET(request: Request) {
  try {
    await hydrateFromDatabase();
    return apiSuccess(listAdminProducts(await getAdminSession(request)));
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await hydrateFromDatabase();
    const product = createAdminProduct(
      await getAdminSession(request),
      await request.json(),
    );
    return apiSuccess({ product }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    await hydrateFromDatabase();
    const body = (await request.json()) as { id?: string };
    const product = updateAdminProduct(
      await getAdminSession(request),
      body.id ?? "",
      body,
    );
    return apiSuccess({ product });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await hydrateFromDatabase();
    const id = new URL(request.url).searchParams.get("id") ?? "";
    return apiSuccess(softDeleteAdminProduct(await getAdminSession(request), id));
  } catch (error) {
    return handleApiError(error);
  }
}
