import { fail, json, withAuth } from "@/lib/server/api";
import { createSubscriptionInvoice } from "@/lib/server/billing";
import { notify, esc } from "@/lib/server/notify";
import { getBot } from "@/lib/server/bot";

/** «Попросить партнёра»: бот отправляет второму партнёру ссылку на оплату */
export const POST = withAuth(async (_req, { user, couple }) => {
  const partner = couple.partner;
  if (!partner) return fail("Сначала пригласите партнёра");
  try {
    const { link, price } = await createSubscriptionInvoice(partner, couple, "sub");
    const r = await notify(
      partner,
      `👑 ${esc(user.name || "Партнёр")} хочет открыть Premium для вас двоих: все игры и темы за ${price} ⭐ в месяц. Автопродление можно отключить в любой момент в профиле.`,
      { button: getBot() ? { text: `Оплатить ${price} ⭐`, url: link } : { text: "Открыть", startParam: "premium" } },
    );
    return json({ sent: r.sent, reason: r.sent ? undefined : r.reason });
  } catch (e) {
    return fail((e as Error).message, 409);
  }
});
