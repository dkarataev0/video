import { fail, json, withAuth } from "@/lib/server/api";
import { refundPayment } from "@/lib/server/billing";

/** Возврат Stars по запросу пользователя: refundStarPayment(charge_id) */
export const POST = withAuth(async (req, { isAdmin }) => {
  if (!isAdmin) return fail("forbidden", 403);
  const { paymentId } = await req.json().catch(() => ({}));
  try {
    await refundPayment(String(paymentId));
    return json({ ok: true });
  } catch (e) {
    return fail((e as Error).message, 409);
  }
});
