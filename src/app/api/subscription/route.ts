import { fail, json, withAuth } from "@/lib/server/api";
import { setAutoRenew } from "@/lib/server/billing";

/** Отключить / включить автопродление (editUserStarSubscription) */
export const POST = withAuth(async (req, { user, couple }) => {
  const { action } = await req.json().catch(() => ({}));
  if (action !== "cancel" && action !== "reactivate") return fail("Неизвестное действие");
  try {
    const s = await setAutoRenew(user, couple.id, action === "reactivate");
    return json({ status: s.status, paidUntil: s.paidUntil });
  } catch (e) {
    return fail((e as Error).message, 409);
  }
});
