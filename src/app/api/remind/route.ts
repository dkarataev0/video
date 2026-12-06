import { db } from "@/lib/server/db";
import { fail, json, withAuth } from "@/lib/server/api";
import { notify, esc } from "@/lib/server/notify";

const COOLDOWN_MS = 60 * 60 * 1000;

/** Напоминание партнёру через бота */
export const POST = withAuth(async (req, { user, couple }) => {
  const partner = couple.partner;
  if (!partner) return fail("Сначала пригласите партнёра");
  const { gameId } = await req.json().catch(() => ({}));
  const game = typeof gameId === "string" ? await db.game.findUnique({ where: { id: gameId } }) : null;
  if (!game) return fail("Игра не найдена", 404);
  const last = await db.reminder.findFirst({ where: { coupleId: couple.id, gameId: game.id, fromUserId: user.id }, orderBy: { createdAt: "desc" } });
  if (last && Date.now() - last.createdAt.getTime() < COOLDOWN_MS) {
    return json({ sent: false, reason: "cooldown", minutes: Math.ceil((COOLDOWN_MS - (Date.now() - last.createdAt.getTime())) / 60000) });
  }
  const r = await notify(partner, `💌 ${esc(user.name || "Партнёр")} ждёт твоих ответов в «${esc(game.title)}» — ответь, и откроются результаты!`, {
    button: { text: "Ответить ›", startParam: `game_${game.id}` },
  });
  if (!r.sent) return json({ sent: false, reason: r.reason });
  await db.reminder.create({ data: { coupleId: couple.id, gameId: game.id, fromUserId: user.id } });
  return json({ sent: true });
});
