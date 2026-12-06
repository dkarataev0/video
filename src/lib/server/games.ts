import "server-only";
import type { User } from "@prisma/client";
import { db } from "./db";
import type { CoupleView } from "./users";
import { gameAccess, type PremiumState } from "./premium";

export async function listGames(user: User, couple: CoupleView, premium: PremiumState, dailyId: string | null) {
  const games = await db.game.findMany({
    orderBy: [{ isFree: "desc" }, { order: "asc" }],
    include: { category: true, questions: { select: { id: true } } },
  });
  const answers = await db.answer.findMany({ where: { coupleId: couple.id }, select: { userId: true, questionId: true } });
  const byQ = new Map<string, Set<string>>();
  for (const a of answers) {
    const s = byQ.get(a.questionId) ?? new Set();
    s.add(a.userId);
    byQ.set(a.questionId, s);
  }
  return games.map((g) => {
    const total = g.questions.length;
    const count = (uid?: string) => (uid ? g.questions.filter((q) => byQ.get(q.id)?.has(uid)).length : 0);
    const mine = count(user.id);
    const theirs = count(couple.partner?.id);
    const access = gameAccess(g, premium, dailyId);
    return {
      id: g.id,
      slug: g.slug,
      title: g.title,
      description: g.description,
      format: g.format,
      isFree: g.isFree,
      isTrending: g.isTrending,
      isDaily: g.id === dailyId,
      locked: access === "locked",
      category: { slug: g.category.slug, title: g.category.title, isAdult: g.category.isAdult },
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
  return { game, mine, theirs, meDone: mine.length >= total, partnerDone: !!couple.partner && theirs.length >= total };
}
