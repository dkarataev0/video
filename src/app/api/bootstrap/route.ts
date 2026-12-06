import { db } from "@/lib/server/db";
import { json, withAuth } from "@/lib/server/api";
import { getPremium } from "@/lib/server/premium";
import { coupleView, person, premiumView } from "@/lib/server/views";

/** Старт Mini App: профиль, пара, Premium и разбор start_param из проверенного initData */
export const GET = withAuth(async (_req, { user, couple, init, isAdmin }) => {
  const premium = await getPremium(couple);
  const sp = init.startParam;
  let start: { type: string; value?: string } | null = null;
  if (sp?.startsWith("inv_")) start = { type: "invite", value: sp.slice(4) };
  else if (sp?.startsWith("game_")) {
    const g = await db.game.findUnique({ where: { id: sp.slice(5) }, select: { slug: true } });
    if (g) start = { type: "game", value: g.slug };
  } else if (sp?.startsWith("gift_")) start = { type: "gift", value: sp.slice(5) };
  else if (sp === "premium" || sp === "winback" || sp === "subscription") start = { type: sp };

  return json({
    user: { ...person(user), name: user.name, topics: user.topics, onboarded: !!user.onboardedAt, allowsWriteToPm: user.allowsWriteToPm, ageConfirmed: !!user.ageConfirmedAt },
    couple: coupleView(couple),
    premium: premiumView(premium, user.id),
    start,
    startKey: sp ? `${init.authDate}:${sp}` : null,
    isAdmin,
  });
});
