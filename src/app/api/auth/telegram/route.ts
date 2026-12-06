import { NextResponse, type NextRequest } from "next/server";
import { env, safeReturnTo, SITE_URL } from "@/lib/server/env";
import { randomToken } from "@/lib/server/crypto";
import { setOAuthState } from "@/lib/server/session";
import { authError } from "@/lib/server/oauth";
import { telegramBotId } from "@/lib/server/telegram";

// Telegram Login без виджета: oauth.telegram.org возвращает подписанные данные в #tgAuthResult
export async function GET(req: NextRequest) {
  const returnTo = safeReturnTo(req.nextUrl.searchParams.get("returnTo"), "/onboarding");
  if (!env.telegramBotToken) return authError("telegram_not_configured", returnTo);
  await setOAuthState({ state: randomToken(8), returnTo, provider: "telegram" });
  const url = new URL("https://oauth.telegram.org/auth");
  url.search = new URLSearchParams({
    bot_id: telegramBotId(),
    origin: SITE_URL,
    embed: "0",
    request_access: "write",
    return_to: `${SITE_URL}/auth/telegram`,
  }).toString();
  return NextResponse.redirect(url);
}
