import { apiSuccess } from "@/server/lib/apiResponse";

export async function GET() {
  return apiSuccess({
    status: "ok",
    service: "kopi-kami",
    timestamp: new Date().toISOString(),
  });
}
