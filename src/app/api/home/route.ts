import { json, withAuth } from "@/lib/server/api";
import { listGames } from "@/lib/server/games";
import { gameOfDay, getPremium } from "@/lib/server/premium";
import { coupleView, premiumView } from "@/lib/server/views";

export const GET = withAuth(async (_req, { user, couple }) => {
  const [premium, daily] = await Promise.all([getPremium(couple), gameOfDay()]);
  const games = await listGames(user, couple, premium, daily?.id ?? null);
  return json({
    me: { name: user.name || "Я", avatar: user.avatar, topics: user.topics },
    couple: coupleView(couple),
    premium: premiumView(premium, user.id),
    dailySlug: daily?.slug ?? null,
    games,
  });
});
