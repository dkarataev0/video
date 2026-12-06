import { fail, json, withAuth } from "@/lib/server/api";
import { createGiftInvoice, createPackInvoice, createSubscriptionInvoice } from "@/lib/server/billing";
import { PACKS, type PackSlug } from "@/lib/catalog";

/** Ссылка на счёт в Stars для WebApp.openInvoice */
export const POST = withAuth(async (req, { user, couple }) => {
  const { kind, pack } = await req.json().catch(() => ({}));
  try {
    if (kind === "subscription" || kind === "winback") return json(await createSubscriptionInvoice(user, couple, kind === "winback" ? "wb" : "sub"));
    if (kind === "gift") return json(await createGiftInvoice(user));
    if (kind === "pack" && PACKS.some((p) => p.slug === pack)) return json(await createPackInvoice(user, couple, pack as PackSlug));
    return fail("Неизвестная покупка");
  } catch (e) {
    return fail((e as Error).message, 409);
  }
});
