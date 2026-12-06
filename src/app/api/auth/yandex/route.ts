import { NextResponse, type NextRequest } from "next/server";
import { env, safeReturnTo } from "@/lib/server/env";
import { randomToken } from "@/lib/server/crypto";
import { setOAuthState } from "@/lib/server/session";
import { authError, redirectUri } from "@/lib/server/oauth";

// Яндекс ID: https://yandex.ru/dev/id/doc/ru/codes/code-url
export async function GET(req: NextRequest) {
  const returnTo = safeReturnTo(req.nextUrl.searchParams.get("returnTo"), "/onboarding");
  if (!env.yandexClientId || !env.yandexClientSecret) return authError("yandex_not_configured", returnTo);
  const state = randomToken(16);
  await setOAuthState({ state, returnTo, provider: "yandex" });
  const url = new URL("https://oauth.yandex.ru/authorize");
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: env.yandexClientId,
    redirect_uri: redirectUri("yandex"),
    state,
    force_confirm: "no",
  }).toString();
  return NextResponse.redirect(url);
}
