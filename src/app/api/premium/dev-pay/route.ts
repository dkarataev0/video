import { fail, json, withAuth } from "@/lib/server/api";
import { devPay } from "@/lib/server/billing";
import { isDev } from "@/lib/server/env";

/** Только NODE_ENV=development без бота: имитация оплаты dev-счёта */
export const POST = withAuth(async (req, { user }) => {
  if (!isDev) return fail("not found", 404);
  const { link } = await req.json().catch(() => ({}));
  try {
    await devPay(user, String(link));
    return json({ status: "paid" });
  } catch (e) {
    return fail((e as Error).message);
  }
});
