import { apiSuccess } from "@/server/lib/apiResponse";
import { getPosSession, isGoogleOAuthConfigured } from "@/server/lib/auth";

export async function GET(request: Request) {
  const session = await getPosSession(request);
  return apiSuccess({
    authenticated: Boolean(session),
    oauth_configured: isGoogleOAuthConfigured(),
    user: session,
  });
}
