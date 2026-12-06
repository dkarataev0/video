import { db } from "@/lib/server/db";
import { fail, json, withAuth } from "@/lib/server/api";
import { person } from "@/lib/server/views";

export const GET = withAuth<{ params: Promise<{ code: string }> }>(async (_req, { couple }, ctx) => {
  const { code } = await ctx.params;
  const gift = await db.gift.findUnique({ where: { code } });
  if (!gift || !gift.paidAt) return fail("Подарок не найден", 404);
  const buyer = await db.user.findUnique({ where: { id: gift.buyerUserId } });
  return json({ from: person(buyer), redeemed: !!gift.redeemedAt, mine: gift.redeemedCoupleId === couple.id });
});
