import { fail, json, withAuth } from "@/lib/server/api";
import { getGameWithState } from "@/lib/server/games";
import { gameAccess, gameOfDay, getPremium } from "@/lib/server/premium";
import { parseAnswer } from "@/lib/answers";
import { person } from "@/lib/server/views";

export const GET = withAuth<{ params: Promise<{ slug: string }> }>(async (_req, { user, couple }, ctx) => {
  const { slug } = await ctx.params;
  const state = await getGameWithState(slug, user, couple);
  if (!state) return fail("Игра не найдена", 404);
  const { game } = state;
  const [premium, daily] = await Promise.all([getPremium(couple), gameOfDay()]);
  const access = gameAccess(game, premium, daily?.id ?? null);
  const locked = access === "locked";
  // Платная игра без доступа: видно название, число вопросов и первый вопрос
  const questions = (locked ? game.questions.slice(0, 1) : game.questions).map((q) => ({ id: q.id, text: q.text, options: q.options }));
  return json({
    game: { id: game.id, slug: game.slug, title: game.title, description: game.description, format: game.format, isAdult: game.category.isAdult, category: game.category.title, total: game.questions.length },
    access,
    locked,
    needsAge: game.category.isAdult && !user.ageConfirmedAt,
    questions,
    answers: locked ? {} : Object.fromEntries(state.mine.map((a) => [a.questionId, parseAnswer(a.value)])),
    meDone: state.meDone,
    partnerDone: state.partnerDone,
    me: { name: user.name || "Я", avatar: user.avatar },
    partner: person(couple.partner),
  });
});
