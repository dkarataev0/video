import { z } from "zod";
import { db } from "@/lib/server/db";
import { apiAuth, fail, json } from "@/lib/server/api";
import { canPlay } from "@/lib/server/games";
import { FORMAT_BY_KEY } from "@/lib/catalog";
import type { AnswerValue } from "@/lib/answers";

const Value = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("option"), value: z.string().min(1).max(120) }),
  z.object({ kind: z.literal("text"), text: z.string().trim().min(1).max(1000) }),
  z.object({ kind: z.literal("media"), mediaId: z.string().min(1).max(40) }),
]);
const Body = z.object({ questionId: z.string().min(1), value: Value });

export async function POST(req: Request) {
  const a = await apiAuth();
  if (!a) return fail("unauthorized", 401);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("Некорректный ответ");
  const { questionId } = parsed.data;
  const value = parsed.data.value as AnswerValue;

  const q = await db.question.findUnique({ where: { id: questionId }, include: { game: { include: { category: true, questions: { select: { id: true } } } } } });
  if (!q) return fail("Вопрос не найден", 404);
  const { game } = q;
  if (!(await canPlay(game, a.user, a.couple))) return fail("Игра доступна в Premium", 402);
  if (game.category.isAdult && !a.user.ageConfirmedAt) return fail("Подтвердите возраст", 403);

  const meta = FORMAT_BY_KEY[game.format];
  const valid =
    meta.input === "options"
      ? (value.kind === "option" && q.options.includes(value.value)) || (meta.custom && value.kind === "text" && value.text.length <= 120)
      : meta.input === "text"
        ? value.kind === "text"
        : value.kind === "media" &&
          (await db.media.count({ where: { id: value.mediaId, ownerId: a.user.id, coupleId: a.couple.id } })) > 0;
  if (!valid) return fail("Ответ не подходит к этому вопросу");

  // После того как оба ответили, результаты зафиксированы
  const partner = a.couple.partner;
  if (partner) {
    const qids = game.questions.map((x) => x.id);
    const [mine, theirs] = await Promise.all([
      db.answer.count({ where: { coupleId: a.couple.id, userId: a.user.id, questionId: { in: qids } } }),
      db.answer.count({ where: { coupleId: a.couple.id, userId: partner.id, questionId: { in: qids } } }),
    ]);
    if (mine >= qids.length && theirs >= qids.length) return fail("Результаты уже открыты — ответы изменить нельзя", 409);
  }

  await db.answer.upsert({
    where: { coupleId_userId_questionId: { coupleId: a.couple.id, userId: a.user.id, questionId } },
    update: { value },
    create: { coupleId: a.couple.id, userId: a.user.id, questionId, value },
  });
  return json({ ok: true });
}
