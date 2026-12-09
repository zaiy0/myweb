import { env } from "@/server/config/env";
import {
  createOAuthState,
  isAdminOAuthRole,
  isGoogleOAuthConfigured,
  type OAuthRole,
} from "@/server/lib/auth";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const roleParam = url.searchParams.get("role");
  const role: OAuthRole =
    roleParam === "barista" ||
    roleParam === "owner" ||
    roleParam === "head_barista"
      ? roleParam
      : "kasir";

  if (!isGoogleOAuthConfigured()) {
    const dest = isAdminOAuthRole(role) ? "/admin" : "/pos";
    return NextResponse.redirect(
      new URL(`${dest}?auth_error=oauth_not_configured`, url.origin),
    );
  }

  const state = await createOAuthState(role);
  const redirectUri = `${url.origin}/api/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: env.googleClientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  return NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`,
  );
}
