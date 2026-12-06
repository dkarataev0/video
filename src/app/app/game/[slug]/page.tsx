import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/users";
import { canPlay, getGameWithState } from "@/lib/server/games";
import { QuestionFlow } from "@/components/app/QuestionFlow";
import { AgeGate } from "@/components/app/AgeGate";
import { Waiting } from "@/components/app/Waiting";
import { parseAnswer } from "@/lib/answers";
import type { FormatKey } from "@/lib/catalog";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const g = await db.game.findUnique({ where: { slug }, select: { title: true } });
  return { title: g?.title ?? "Игра" };
}

export default async function GamePage({ params }: Params) {
  const { slug } = await params;
  const { user, couple } = await requireUser();
  const state = await getGameWithState(slug, user, couple);
  if (!state) notFound();
  const { game, mine, meDone, partnerDone } = state;

  if (!(await canPlay(game, user, couple))) redirect(`/app/premium?game=${slug}`);
  if (game.category.isAdult && !user.ageConfirmedAt) return <AgeGate />;
  if (meDone && partnerDone) redirect(`/app/game/${slug}/results`);

  const partner = couple.partner ? { name: couple.partner.name || "Партнёр", avatar: couple.partner.avatar } : null;
  if (meDone) {
    return <Waiting gameId={game.id} title={game.title} format={game.format as FormatKey} partner={partner} />;
  }

  return (
    <QuestionFlow
      game={{ id: game.id, slug: game.slug, title: game.title, format: game.format as FormatKey }}
      questions={game.questions.map((q) => ({ id: q.id, text: q.text, options: q.options }))}
      answers={Object.fromEntries(mine.map((a) => [a.questionId, parseAnswer(a.value)]))}
      me={{ name: user.name || "Я", avatar: user.avatar }}
      partner={partner}
    />
  );
}
