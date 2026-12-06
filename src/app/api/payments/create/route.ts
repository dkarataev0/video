import { apiAuth, fail, json } from "@/lib/server/api";
import { createPayment } from "@/lib/server/payments";
import { PLANS, type PlanId } from "@/lib/catalog";

export async function POST(req: Request) {
  const a = await apiAuth();
  if (!a) return fail("unauthorized", 401);
  const { plan } = await req.json().catch(() => ({}));
  if (!(plan in PLANS)) return fail("Неизвестный тариф");
  try {
    return json(await createPayment(a.user.id, plan as PlanId));
  } catch (e) {
    return fail((e as Error).message, 502);
  }
}
