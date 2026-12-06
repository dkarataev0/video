import { NextResponse, type NextRequest } from "next/server";
import { env, safeReturnTo } from "@/lib/server/env";
import { pkceChallenge, randomToken } from "@/lib/server/crypto";
import { setOAuthState } from "@/lib/server/session";
import { authError, redirectUri } from "@/lib/server/oauth";

// VK ID: OAuth 2.1 + PKCE — https://id.vk.com/about/business/go/docs/ru/vkid/latest/vk-id/connection/api-integration/
export async function GET(req: NextRequest) {
  const returnTo = safeReturnTo(req.nextUrl.searchParams.get("returnTo"), "/onboarding");
  if (!env.vkClientId) return authError("vk_not_configured", returnTo);
  const state = randomToken(16);
  const verifier = randomToken(48);
  await setOAuthState({ state, verifier, returnTo, provider: "vk" });
  const url = new URL("https://id.vk.com/authorize");
  url.search = new URLSearchParams({
    response_type: "code",
    client_id: env.vkClientId,
    redirect_uri: redirectUri("vk"),
    state,
    code_challenge: pkceChallenge(verifier),
    code_challenge_method: "S256",
    scope: "vkid.personal_info",
  }).toString();
  return NextResponse.redirect(url);
}
