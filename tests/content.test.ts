import { test, after } from "node:test";
import assert from "node:assert/strict";
import { db } from "@/lib/server/db";
import { CATEGORIES, CONTENT_STATS } from "@/lib/catalog";

after(() => db.$disconnect());

/** Тексты обещают «N+ игр / вопросов» — реального контента должно быть не меньше. */
test("цифры в текстах не превышают реальный контент", async () => {
  const [games, paidGames, questions, formats, categories] = await Promise.all([
    db.game.count(),
    db.game.count({ where: { isFree: false } }),
    db.question.count(),
    db.game.groupBy({ by: ["format"] }),
    db.category.count(),
  ]);
  assert.ok(games >= CONTENT_STATS.games, `игр ${games} < ${CONTENT_STATS.games}`);
  assert.ok(paidGames >= CONTENT_STATS.paidGames, `платных игр ${paidGames} < ${CONTENT_STATS.paidGames}`);
  assert.ok(questions >= CONTENT_STATS.questions, `вопросов ${questions} < ${CONTENT_STATS.questions}`);
  assert.equal(formats.length, CONTENT_STATS.formats, "«во всех 10 форматах»");
  assert.equal(categories, CATEGORIES.length, "число тем на лендинге = темам в базе");
});
