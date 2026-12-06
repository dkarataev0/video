import { fail, json, withAuth } from "@/lib/server/api";
import { redeemGift } from "@/lib/server/billing";

export const POST = withAuth(async (req, { couple }) => {
  const { code } = await req.json().catch(() => ({}));
  try {
    const until = await redeemGift(String(code || ""), couple.id);
    return json({ until });
  } catch (e) {
    return fail((e as Error).message, 409);
  }
});
