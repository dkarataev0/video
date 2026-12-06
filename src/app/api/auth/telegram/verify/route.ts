import { NextResponse, type NextRequest } from "next/server";
import { takeOAuthState } from "@/lib/server/session";
import { verifyTelegramAuth } from "@/lib/server/telegram";
import { signIn } from "@/lib/server/users";

export async function POST(req: NextRequest) {
  const data = (await req.json().catch(() => null)) as Record<string, string | number> | null;
  const saved = await takeOAuthState();
  if (!data || !verifyTelegramAuth(data)) return NextResponse.json({ error: "Не удалось проверить вход через Telegram" }, { status: 401 });
  await signIn({
    provider: "telegram",
    providerId: String(data.id),
    name: String(data.first_name || data.username || ""),
    avatar: data.photo_url ? String(data.photo_url) : null,
  });
  return NextResponse.json({ ok: true, returnTo: saved?.returnTo || "/app" });
}
