import { env } from "@/server/config/env";
import {
  consumeOAuthState,
  isAdminOAuthRole,
  isGoogleOAuthConfigured,
  resolveAdminRoleForEmail,
  resolveRoleForEmail,
  ROLE_PERMISSIONS,
  setAdminSession,
  setPosSession,
} from "@/server/lib/auth";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  const requestedRole = await consumeOAuthState(state);
  const targetPath =
    requestedRole && isAdminOAuthRole(requestedRole) ? "/admin" : "/pos";

  if (error || !code || !requestedRole || !isGoogleOAuthConfigured()) {
    return NextResponse.redirect(
      new URL(`${targetPath}?auth_error=oauth_failed`, url.origin),
    );
  }

  try {
    const redirectUri = `${url.origin}/api/auth/google/callback`;
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.googleClientId,
        client_secret: env.googleClientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) {
      return NextResponse.redirect(
        new URL(`${targetPath}?auth_error=token_exchange`, url.origin),
      );
    }
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    const userRes = await fetch(
      "https://www.googleapis.com/oauth2/v3/userinfo",
      { headers: { Authorization: `Bearer ${tokenJson.access_token}` } },
    );
    if (!userRes.ok) {
      return NextResponse.redirect(
        new URL(`${targetPath}?auth_error=userinfo`, url.origin),
      );
    }
    const profile = (await userRes.json()) as {
      sub: string;
      name?: string;
      email?: string;
      picture?: string;
    };
    const email = profile.email ?? "";
    const fullName = profile.name || email.split("@")[0] || "Staf";

    if (isAdminOAuthRole(requestedRole)) {
      const resolved = resolveAdminRoleForEmail(email, requestedRole);
      if (!resolved) {
        return NextResponse.redirect(
          new URL("/admin?auth_error=forbidden_email", url.origin),
        );
      }
      await setAdminSession({
        user_id: `google_${profile.sub}`,
        name: fullName,
        email,
        picture: profile.picture,
        role: resolved,
        logged_in_at: new Date().toISOString(),
      });
      return NextResponse.redirect(new URL("/admin/dashboard", url.origin));
    }

    const resolved = resolveRoleForEmail(email, requestedRole);
    if (!resolved) {
      return NextResponse.redirect(
        new URL("/pos?auth_error=forbidden_email", url.origin),
      );
    }
    await setPosSession({
      employee_id: `google_${profile.sub}`,
      full_name: fullName,
      email,
      picture: profile.picture,
      role: resolved,
      permissions: ROLE_PERMISSIONS[resolved],
      logged_in_at: new Date().toISOString(),
    });
    return NextResponse.redirect(new URL("/pos", url.origin));
  } catch {
    return NextResponse.redirect(
      new URL(`${targetPath}?auth_error=oauth_failed`, url.origin),
    );
  }
}
