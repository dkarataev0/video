import type { Metadata } from "next";
import { db } from "@/lib/server/db";
import { getCurrentUser, getCouple } from "@/lib/server/users";
import { providers, SITE_URL } from "@/lib/server/env";
import { CATEGORIES } from "@/lib/catalog";
import { Onboarding, type OnbStep } from "@/components/onboarding/Onboarding";

export const metadata: Metadata = {
  title: "Начать",
  description: "Пара шагов — и можно играть вдвоём: имя, фото, темы и приглашение партнёра.",
  alternates: { canonical: "/onboarding" },
};

const STEPS: OnbStep[] = ["name", "photo", "games", "topics", "login", "invite"];

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await getCurrentUser();
  const couple = user ? await getCouple(user.id) : null;

  const counts = await db.question.groupBy({ by: ["gameId"], _count: true });
  const games = await db.game.findMany({ select: { id: true, category: { select: { slug: true } } } });
  const perCat: Record<string, number> = {};
  const byGame = new Map(counts.map((c) => [c.gameId, c._count]));
  for (const g of games) perCat[g.category.slug] = (perCat[g.category.slug] ?? 0) + (byGame.get(g.id) ?? 0);

  const initialStep = STEPS.includes(sp.step as OnbStep) ? (sp.step as OnbStep) : "name";

  return (
    <Onboarding
      initialStep={initialStep}
      authError={sp.auth_error ?? null}
      providers={providers}
      categories={CATEGORIES.map((c) => ({ ...c, count: perCat[c.slug] ?? 0 }))}
      user={user ? { name: user.name, avatar: user.avatar, topics: user.topics } : null}
      invite={couple ? { code: couple.inviteCode, url: `${SITE_URL}/join/${couple.inviteCode}` } : null}
      partner={couple?.partner ? { name: couple.partner.name, avatar: couple.partner.avatar } : null}
    />
  );
}
