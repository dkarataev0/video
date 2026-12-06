import { db } from "@/lib/server/db";
import { fail, json, withAuth } from "@/lib/server/api";
import { getGameWithState } from "@/lib/server/games";
import { getPremium } from "@/lib/server/premium";
import { track } from "@/lib/server/events";
import { person } from "@/lib/server/views";
import { answersMatch, parseAnswer } from "@/lib/answers";
import { FORMAT_BY_KEY, type FormatKey } from "@/lib/catalog";

/** Результаты открыты всегда, когда ответили оба — независимо от Premium */
export const GET = withAuth<{ params: Promise<{ slug: string }> }>(async (_req, { user, couple }, ctx) => {
  const { slug } = await ctx.params;
  const state = await getGameWithState(slug, user, couple);
  if (!state) return fail("Игра не найдена", 404);
  if (!state.meDone || !state.partnerDone || !couple.partner) return fail("Результаты откроются, когда ответите оба", 409);

  const { game } = state;
  const format = game.format as FormatKey;
  const mine = new Map(state.mine.map((a) => [a.questionId, parseAnswer(a.value)]));
  const theirs = new Map(state.theirs.map((a) => [a.questionId, parseAnswer(a.value)]));
  const rows = game.questions.map((q) => {
    const a = mine.get(q.id) ?? null;
    const b = theirs.get(q.id) ?? null;
    return { id: q.id, text: q.text, a, b, match: answersMatch(format, a, b, user.id, couple.partner!.id) };
  });
  const matches = rows.filter((r) => r.match).length;
  const scored = FORMAT_BY_KEY[format].scored;

  let firstEver = false;
  if (!couple.firstResultAt) {
    const r = await db.couple.updateMany({ where: { id: couple.id, firstResultAt: null }, data: { firstResultAt: new Date() } });
    if (r.count) {
      firstEver = true;
      await track("first_result", { userId: user.id, coupleId: couple.id, props: { game: game.slug } });
    }
  }
  const premium = await getPremium(couple);
  return json({
    game: { id: game.id, slug: game.slug, title: game.title, format },
    me: person(user),
    partner: person(couple.partner),
    rows,
    matches,
    total: rows.length,
    pct: scored ? Math.round((matches / Math.max(1, rows.length)) * 100) : null,
    firstEver,
    // Пейвол — после первого показа результатов, если нет Premium
    showPaywall: !premium.active && !user.paywallShownAt,
  });
});
