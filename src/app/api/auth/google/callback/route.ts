import { setAdminSession } from "@/lib/adminAuth";
import {
  consumeOAuthState,
  isAdminOAuthRole,
  resolveAdminRoleForEmail,
  resolveRoleForEmail,
  ROLE_PERMISSIONS,
  setPosSession,
} from "@/lib/googleAuth";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface GoogleTokenResponse {
  access_token?: string;
}

interface GoogleUserInfo {
  sub?: string;
  name?: string;
  email?: string;
  picture?: string;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  const requestedRole = await consumeOAuthState(state);
  const isAdmin = Boolean(requestedRole && isAdminOAuthRole(requestedRole));
  const basePath = isAdmin ? "/admin/dashboard" : "/pos";

  if (error || !code) {
    return NextResponse.redirect(
      new URL(`${basePath}?error=oauth_cancelled`, url.origin),
    );
  }

  if (!requestedRole) {
    return NextResponse.redirect(
      new URL("/pos?error=invalid_state", url.origin),
    );
  }

  const redirectUri =
    process.env.GOOGLE_REDIRECT_URI ??
    `${url.origin}/api/auth/google/callback`;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID ?? "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    const tokens = (await tokenRes.json()) as GoogleTokenResponse;
    if (!tokenRes.ok || !tokens.access_token) {
      return NextResponse.redirect(
        new URL(`${basePath}?error=token_exchange_failed`, url.origin),
      );
    }

    const userRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    const profile = (await userRes.json()) as GoogleUserInfo;

    if (!userRes.ok || !profile.email) {
      return NextResponse.redirect(
        new URL(`${basePath}?error=userinfo_failed`, url.origin),
      );
    }

    if (isAdminOAuthRole(requestedRole)) {
      const adminRole = resolveAdminRoleForEmail(profile.email, requestedRole);
      if (!adminRole) {
        return NextResponse.redirect(
          new URL("/admin/dashboard?error=email_not_authorized", url.origin),
        );
      }
      await setAdminSession({
        user_id: profile.sub ?? profile.email,
        name: profile.name ?? profile.email.split("@")[0] ?? "Owner",
        email: profile.email,
        role: adminRole,
        logged_in_at: new Date().toISOString(),
      });
      return NextResponse.redirect(new URL("/admin/dashboard", url.origin));
    }

    const role = resolveRoleForEmail(profile.email, requestedRole);
    if (!role) {
      return NextResponse.redirect(
        new URL("/pos?error=email_not_authorized", url.origin),
      );
    }
    await setPosSession({
      employee_id: profile.sub ?? profile.email,
      full_name: profile.name ?? profile.email.split("@")[0],
      email: profile.email,
      picture: profile.picture,
      role,
      permissions: ROLE_PERMISSIONS[role],
      logged_in_at: new Date().toISOString(),
    });

    return NextResponse.redirect(new URL("/pos", url.origin));
  } catch {
    return NextResponse.redirect(
      new URL(`${basePath}?error=oauth_error`, url.origin),
    );
  }
}
