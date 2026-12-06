import "server-only";
import { NextResponse } from "next/server";
import { SITE_URL } from "./env";

export const redirectUri = (provider: string) => `${SITE_URL}/api/auth/${provider}/callback`;

export function authError(code: string, returnTo = "/onboarding?step=login") {
  const url = new URL(returnTo.includes("step=") ? returnTo : "/onboarding?step=login", SITE_URL);
  url.searchParams.set("auth_error", code);
  return NextResponse.redirect(url);
}
