import { NextResponse, type NextRequest } from "next/server";
import { env, SITE_URL } from "@/lib/server/env";
import { takeOAuthState } from "@/lib/server/session";
import { authError } from "@/lib/server/oauth";
import { signIn } from "@/lib/server/users";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const saved = await takeOAuthState();
  const code = sp.get("code");
  if (!saved || saved.provider !== "yandex" || saved.state !== sp.get("state") || !code) return authError("yandex_state");
  try {
    const tokenRes = await fetch("https://oauth.yandex.ru/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        client_id: env.yandexClientId,
        client_secret: env.yandexClientSecret,
      }),
    });
    const token = await tokenRes.json();
    if (!token.access_token) throw new Error(JSON.stringify(token));
    const info = await (await fetch("https://login.yandex.ru/info?format=json", {
      headers: { Authorization: `OAuth ${token.access_token}` },
    })).json();
    if (!info.id) throw new Error("no id");
    const avatar = info.is_avatar_empty === false && info.default_avatar_id
      ? `https://avatars.yandex.net/get-yapic/${info.default_avatar_id}/islands-200`
      : null;
    await signIn({ provider: "yandex", providerId: String(info.id), name: info.first_name || info.display_name, avatar });
    return NextResponse.redirect(new URL(saved.returnTo, SITE_URL));
  } catch (e) {
    console.error("[auth/yandex]", e);
    return authError("yandex_failed", saved.returnTo);
  }
}
