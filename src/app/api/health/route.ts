import { connection } from "next/server";
import { db } from "@/lib/server/db";
import { env } from "@/lib/server/env";

/** Публичная проверка деплоя: база отвечает, контент на месте, бот настроен. Без секретов и деталей ошибок. */
export async function GET() {
  await connection();
  const bot = { token: env.hasRealBot, username: !!env.botUsername, app: !!env.appShortName };
  try {
    const [games, questions] = await Promise.all([db.game.count(), db.question.count()]);
    return Response.json({ ok: true, db: true, games, questions, bot });
  } catch (e) {
    const code = (e as { code?: string; errorCode?: string })?.code ?? (e as { errorCode?: string })?.errorCode;
    console.error("health: db error", e);
    return Response.json({ ok: false, db: false, code: code ?? "unknown", bot }, { status: 503 });
  }
}
