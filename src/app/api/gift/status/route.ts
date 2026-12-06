import { db } from "@/lib/server/db";
import { fail, json, withAuth } from "@/lib/server/api";
import { miniAppLink } from "@/lib/server/env";

export const GET = withAuth(async (req, { user }) => {
  const id = new URL(req.url).searchParams.get("id") || "";
  const gift = await db.gift.findUnique({ where: { id } });
  if (!gift || gift.buyerUserId !== user.id) return fail("not found", 404);
  return json({ paid: !!gift.paidAt, link: gift.paidAt ? miniAppLink(`gift_${gift.code}`) : null });
});
