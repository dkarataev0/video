import "server-only";
import type { User } from "@prisma/client";
import { db } from "./db";
import type { CoupleView } from "./users";

export async function getPremiumUntil(userIds: (string | null | undefined)[]) {
  const ids = userIds.filter(Boolean) as string[];
  const sub = await db.subscription.findFirst({
    where: { userId: { in: ids }, status: "succeeded", paidUntil: { gt: new Date() } },
    orderBy: { paidUntil: "desc" },
  });
  return sub?.paidUntil ?? null;
}

export type GameListItem = Awaited<ReturnType<typeof listGames>>[number];

export async function listGames(user: User, couple: CoupleView) {
  const games = await db.game.findMany({
    orderBy: [{ isFree: "desc" }, { order: "asc" }],
    include: { category: true, _count: { select: { questions: true } } },
  });
  const counts = await db.answer.groupBy({
    by: ["userId", "questionId"],
    where: { coupleId: couple.id },
  });
  const qToGame = new Map(
    (await db.question.findMany({ select: { id: true, gameId: true } })).map((q) => [q.id, q.gameId]),
  );
  const progress = new Map<string, Map<string, number>>(); // gameId -> userId -> answered
  for (const c of counts) {
    const gid = qToGame.get(c.questionId);
    if (!gid) continue;
    const m = progress.get(gid) ?? new Map();
    m.set(c.userId, (m.get(c.userId) ?? 0) + 1);
    progress.set(gid, m);
  }
  return games.map((g) => {
    const total = g._count.questions;
    const p = progress.get(g.id);
    const mine = p?.get(user.id) ?? 0;
    const theirs = couple.partner ? (p?.get(couple.partner.id) ?? 0) : 0;
    return {
      id: g.id,
      slug: g.slug,
      title: g.title,
      description: g.description,
      format: g.format,
      isFree: g.isFree,
      isTrending: g.isTrending,
      category: { slug: g.category.slug, title: g.category.title, emoji: g.category.emoji, isAdult: g.category.isAdult },
      total,
      mine,
      meDone: total > 0 && mine >= total,
      partnerDone: total > 0 && theirs >= total,
    };
  });
}

export async function getGameWithState(slug: string, user: User, couple: CoupleView) {
  const game = await db.game.findUnique({
    where: { slug },
    include: { category: true, questions: { orderBy: { order: "asc" } } },
  });
  if (!game) return null;
  const answers = await db.answer.findMany({
    where: { coupleId: couple.id, questionId: { in: game.questions.map((q) => q.id) } },
  });
  const mine = answers.filter((a) => a.userId === user.id);
  const theirs = couple.partner ? answers.filter((a) => a.userId === couple.partner!.id) : [];
  const total = game.questions.length;
  return {
    game,
    mine,
    theirs,
    meDone: mine.length >= total,
    partnerDone: !!couple.partner && theirs.length >= total,
  };
}

export async function canPlay(game: { isFree: boolean }, user: User, couple: CoupleView) {
  if (game.isFree) return true;
  return !!(await getPremiumUntil([user.id, couple.partner?.id]));
}
