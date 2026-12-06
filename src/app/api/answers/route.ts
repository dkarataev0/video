import { plural } from "@/lib/format";
import { z } from "zod";
import { db } from "@/lib/server/db";
import { fail, json, withAuth } from "@/lib/server/api";
import { gameAccess, gameOfDay, getPremium, dayKey } from "@/lib/server/premium";
import { notify, esc } from "@/lib/server/notify";
import { FORMAT_BY_KEY, type FormatKey } from "@/lib/catalog";
import { answersMatch, parseAnswer, type AnswerValue } from "@/lib/answers";

const Value = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("option"), value: z.string().min(1).max(120) }),
  z.object({ kind: z.literal("text"), text: z.string().trim().min(1).max(1000) }),
  z.object({ kind: z.literal("media"), mediaId: z.string().min(1).max(40) }),
]);
const Body = z.object({ questionId: z.string().min(1), value: Value });

export const POST = withAuth(async (req, { user, couple }) => {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("Некорректный ответ");
  const { questionId } = parsed.data;
  const value = parsed.data.value as AnswerValue;

  const q = await db.question.findUnique({ where: { id: questionId }, include: { game: { include: { category: true, questions: { select: { id: true } } } } } });
  if (!q) return fail("Вопрос не найден", 404);
  const { game } = q;
  const [premium, daily] = await Promise.all([getPremium(couple), gameOfDay()]);
  if (gameAccess(game, premium, daily?.id ?? null) === "locked") return fail("Игра доступна в Premium", 402);
  if (game.category.isAdult && !user.ageConfirmedAt) return fail("Подтвердите возраст", 403);

  const meta = FORMAT_BY_KEY[game.format as FormatKey];
  const valid =
    meta.input === "options"
      ? (value.kind === "option" && q.options.includes(value.value)) || (meta.custom && value.kind === "text" && value.text.length <= 120)
      : meta.input === "text"
        ? value.kind === "text"
        : value.kind === "media" && (await db.media.count({ where: { id: value.mediaId, ownerId: user.id, coupleId: couple.id } })) > 0;
  if (!valid) return fail("Ответ не подходит к этому вопросу");

  const partner = couple.partner;
  const qids = game.questions.map((x) => x.id);
  const countFor = (uid: string) => db.answer.count({ where: { coupleId: couple.id, userId: uid, questionId: { in: qids } } });
  const before = await countFor(user.id);
  const theirs = partner ? await countFor(partner.id) : 0;
  if (before >= qids.length && theirs >= qids.length) return fail("Результаты уже открыты — ответы изменить нельзя", 409);

  await db.answer.upsert({
    where: { coupleId_userId_questionId: { coupleId: couple.id, userId: user.id, questionId } },
    update: { value },
    create: { coupleId: couple.id, userId: user.id, questionId, value },
  });

  // Серия дней: считаем день, когда ответили оба
  if (partner) {
    const today = dayKey();
    const since = new Date(`${today}T00:00:00+03:00`);
    const partnerToday = await db.answer.count({ where: { coupleId: couple.id, userId: partner.id, updatedAt: { gte: since } } });
    const lastDay = couple.streakDate?.toISOString().slice(0, 10);
    if (partnerToday > 0 && lastDay !== today) {
      const yesterday = dayKey(new Date(Date.now() - 86400_000));
      await db.couple.update({
        where: { id: couple.id },
        data: { streakDays: lastDay === yesterday ? couple.streakDays + 1 : 1, streakDate: new Date(today) },
      });
    }
  }

  // Только что закончил игру → уведомления
  const completed = before < qids.length && before + 1 >= qids.length;
  if (completed && partner) {
    const name = esc(user.name || "Партнёр");
    if (theirs >= qids.length) {
      const all = await db.answer.findMany({ where: { coupleId: couple.id, questionId: { in: qids } } });
      const get = (uid: string, qid: string) => parseAnswer(all.find((a) => a.userId === uid && a.questionId === qid)?.value);
      const matches = qids.filter((qid) => answersMatch(game.format as FormatKey, get(user.id, qid), get(partner.id, qid), user.id, partner.id)).length;
      const text = meta.scored ? `🎉 Результаты готовы: ${matches} ${plural(matches, "совпадение", "совпадения", "совпадений")} из ${qids.length} в «${esc(game.title)}»` : `🎉 Результаты «${esc(game.title)}» готовы — посмотрите ответы друг друга!`;
      for (const u of [user, partner]) await notify(u, text, { button: { text: "Смотреть", startParam: `game_${game.id}` } });
    } else {
      await notify(partner, `💌 ${name} ответил(а) на «${esc(game.title)}» — твоя очередь!`, {
        button: { text: "Ответить ›", startParam: `game_${game.id}` },
        dedupe: { kind: "turn", ref: `${couple.id}:${game.id}` },
      });
    }
  }
  return json({ ok: true, completed });
});
