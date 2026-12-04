import {
  createOAuthState,
  isGoogleOAuthConfigured,
  type PosRole,
} from "@/lib/googleAuth";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const requested = url.searchParams.get("role");
  const role: PosRole = requested === "barista" ? "barista" : "kasir";

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(new URL("/pos?error=google_not_configured", url.origin));
  }

  const state = await createOAuthState(role);
  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI ??
    `${url.origin}/api/auth/google/callback`;

  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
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
