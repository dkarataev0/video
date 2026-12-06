import { db } from "@/lib/server/db";
import { apiAuth, fail, json } from "@/lib/server/api";
import { appUrl, sendTelegramMessage } from "@/lib/server/telegram";
import { providers } from "@/lib/server/env";

const COOLDOWN_MS = 60 * 60 * 1000;

const esc = (s: string) => s.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]!);

/** Напоминание партнёру через Telegram-бота */
export async function POST(req: Request) {
  const a = await apiAuth();
  if (!a) return fail("unauthorized", 401);
  const partner = a.couple.partner;
  if (!partner) return fail("Сначала пригласите партнёра");
  const { gameId } = await req.json().catch(() => ({}));
  const game = typeof gameId === "string" ? await db.game.findUnique({ where: { id: gameId } }) : null;
  if (!game) return fail("Игра не найдена", 404);

  if (!providers.telegram || !partner.telegramId) {
    return json({ sent: false, reason: "no_telegram" });
  }
  const last = await db.reminder.findFirst({
    where: { coupleId: a.couple.id, gameId: game.id, fromUserId: a.user.id },
    orderBy: { createdAt: "desc" },
  });
  if (last && Date.now() - last.createdAt.getTime() < COOLDOWN_MS) {
    const mins = Math.ceil((COOLDOWN_MS - (Date.now() - last.createdAt.getTime())) / 60000);
    return json({ sent: false, reason: "cooldown", minutes: mins });
  }
  const name = a.user.name || "Партнёр";
  const r = await sendTelegramMessage(
    partner.telegramId,
    `💌 <b>${esc(name)}</b> ждёт твоих ответов в игре «${esc(game.title)}». Ответь — и откроются результаты!`,
    { text: "Ответить ›", url: appUrl(`/app/game/${game.slug}`) },
  );
  if (!r.ok) return json({ sent: false, reason: "send_failed" });
  await db.reminder.create({ data: { coupleId: a.couple.id, gameId: game.id, fromUserId: a.user.id } });
  return json({ sent: true });
}
