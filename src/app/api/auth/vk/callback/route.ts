import { NextResponse, type NextRequest } from "next/server";
import { env, SITE_URL } from "@/lib/server/env";
import { takeOAuthState } from "@/lib/server/session";
import { authError, redirectUri } from "@/lib/server/oauth";
import { signIn } from "@/lib/server/users";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const saved = await takeOAuthState();
  const code = sp.get("code");
  const deviceId = sp.get("device_id");
  if (!saved || saved.provider !== "vk" || saved.state !== sp.get("state") || !code || !deviceId) {
    return authError("vk_state");
  }
  try {
    const tokenRes = await fetch("https://id.vk.com/oauth2/auth", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        code_verifier: saved.verifier!,
        client_id: env.vkClientId,
        device_id: deviceId,
        redirect_uri: redirectUri("vk"),
        state: saved.state,
      }),
    });
    const token = await tokenRes.json();
    if (!token.access_token) throw new Error(JSON.stringify(token));

    const infoRes = await fetch("https://id.vk.com/oauth2/user_info", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: env.vkClientId, access_token: token.access_token }),
    });
    const info = await infoRes.json();
    const u = info.user ?? {};
    const vkId = String(u.user_id ?? token.user_id ?? "");
    if (!vkId) throw new Error("no user id");

    await signIn({ provider: "vk", providerId: vkId, name: u.first_name, avatar: u.avatar || null });
    return NextResponse.redirect(new URL(saved.returnTo, SITE_URL));
  } catch (e) {
    console.error("[auth/vk]", e);
    return authError("vk_failed", saved.returnTo);
  }
}
