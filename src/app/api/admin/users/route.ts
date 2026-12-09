import { apiSuccess, handleApiError } from "@/server/lib/apiResponse";
import { getAdminSession } from "@/server/lib/auth";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import {
  createAdminUser,
  listAdminUsers,
  updateAdminUser,
} from "@/server/services/web-admin/adminService";

export async function GET(request: Request) {
  try {
    await hydrateFromDatabase();
    const users = listAdminUsers(await getAdminSession(request));
    return apiSuccess({ users });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: Request) {
  try {
    await hydrateFromDatabase();
    const user = await createAdminUser(
      await getAdminSession(request),
      await request.json(),
    );
    return apiSuccess({ user }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(request: Request) {
  try {
    await hydrateFromDatabase();
    const user = await updateAdminUser(
      await getAdminSession(request),
      await request.json(),
    );
    return apiSuccess({ user });
  } catch (error) {
    return handleApiError(error);
  }
}
