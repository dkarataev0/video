import "server-only";
import type { SuccessfulPayment, User as TgFrom } from "grammy/types";
import { randomBytes } from "node:crypto";
import { db } from "./db";
import { env, miniAppLink, isDev } from "./env";
import { getBot } from "./bot";
import { getConfig, priceForCouple } from "./config";
import { RENEWAL_GRACE_MS } from "./premium";
import { track } from "./events";
import { notify, esc } from "./notify";
import { APP_NAME, PACKS, SUBSCRIPTION_PERIOD_SECONDS, type PackSlug } from "@/lib/catalog";
import type { CoupleView } from "./users";
import type { User } from "@prisma/client";

/**
 * Payload счетов (≤128 байт):
 *  sub:<coupleId>:<userId>   — подписка (автопродление каждые 30 дней)
 *  wb:<coupleId>:<userId>    — подписка по сниженной цене для вернувшихся
 *  gift:<giftId>             — подарок Premium на 30 дней, разово
 *  pack:<coupleId>:<slug>:<userId> — тематический набор, разово
 */
type Payload =
  | { kind: "sub" | "wb"; coupleId: string; userId: string }
  | { kind: "gift"; giftId: string }
  | { kind: "pack"; coupleId: string; pack: PackSlug; userId: string };

export function parsePayload(p: string): Payload | null {
  const [kind, a, b, c] = p.split(":");
  if ((kind === "sub" || kind === "wb") && a && b) return { kind, coupleId: a, userId: b };
  if (kind === "gift" && a) return { kind, giftId: a };
  if (kind === "pack" && a && b && c && PACKS.some((x) => x.slug === b)) return { kind, coupleId: a, pack: b as PackSlug, userId: c };
  return null;
}

/** Активная подписка пары (в т.ч. отменённая, но ещё оплаченная) */
export function activeSubscription(coupleId: string) {
  return db.subscription.findFirst({
    where: {
      coupleId,
      OR: [
        { status: "active", paidUntil: { gt: new Date(Date.now() - RENEWAL_GRACE_MS) } },
        { status: "canceled", paidUntil: { gt: new Date() } },
      ],
    },
    orderBy: { paidUntil: "desc" },
  });
}

async function invoiceLink(title: string, description: string, payload: string, amount: number, subscription: boolean) {
  const bot = getBot();
  if (!bot) {
    if (isDev) return `dev-invoice:${payload}:${amount}`;
    throw new Error("Бот не настроен");
  }
  return bot.api.createInvoiceLink(title, description, payload, "", "XTR", [{ label: title, amount }], subscription ? { subscription_period: SUBSCRIPTION_PERIOD_SECONDS } : {});
}

/** Счёт на подписку: currency XTR, provider_token пустой, subscription_period 30 дней, одна позиция */
export async function createSubscriptionInvoice(user: User, couple: CoupleView, kind: "sub" | "wb" = "sub") {
  if (await activeSubscription(couple.id)) throw new Error("У вашей пары уже есть подписка");
  const cfg = await getConfig();
  let price = (await priceForCouple(couple.id)).price;
  if (kind === "wb") {
    const eligible = await db.subscription.findFirst({ where: { coupleId: couple.id, status: "expired" } });
    if (!eligible) kind = "sub";
    else price = cfg.winbackPriceStars;
  }
  const link = await invoiceLink(
    `${APP_NAME} Premium для пары`,
    `Все игры и темы для вас двоих. Автопродление каждые 30 дней, отключается в профиле.`,
    `${kind}:${couple.id}:${user.id}`,
    price,
    true,
  );
  return { link, price };
}

export async function createPackInvoice(user: User, couple: CoupleView, slug: PackSlug) {
  const pack = PACKS.find((p) => p.slug === slug);
  if (!pack) throw new Error("Набор не найден");
  if (await activeSubscription(couple.id)) throw new Error("Набор уже входит в вашу подписку");
  if (await db.couplePack.findUnique({ where: { coupleId_packSlug: { coupleId: couple.id, packSlug: slug } } })) throw new Error("Набор уже куплен");
  const { packPriceStars } = await getConfig();
  const link = await invoiceLink(`Набор «${pack.title}»`, `Навсегда для вашей пары`, `pack:${couple.id}:${slug}:${user.id}`, packPriceStars, false);
  return { link, price: packPriceStars };
}

export async function createGiftInvoice(user: User) {
  const { giftPriceStars } = await getConfig();
  const gift = await db.gift.create({ data: { code: randomBytes(6).toString("base64url"), buyerUserId: user.id } });
  const link = await invoiceLink(`Подарок: ${APP_NAME} Premium`, `30 дней Premium для другой пары, без автопродления`, `gift:${gift.id}`, giftPriceStars, false);
  return { link, price: giftPriceStars, giftId: gift.id };
}

/** pre_checkout_query: проверяем payload и что у пары нет активной подписки */
export async function handlePreCheckout(fromId: number, payload: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const p = parsePayload(payload);
  if (!p) return { ok: false, error: "Неизвестный счёт" };
  const user = await db.user.findUnique({ where: { telegramId: BigInt(fromId) } });
  if (!user) return { ok: false, error: "Откройте приложение и попробуйте снова" };

  if (p.kind === "gift") {
    const g = await db.gift.findUnique({ where: { id: p.giftId } });
    return g && !g.paidAt && g.buyerUserId === user.id ? { ok: true } : { ok: false, error: "Этот подарок уже оплачен" };
  }
  if (p.userId !== user.id) return { ok: false, error: "Счёт выставлен другому пользователю" };
  const couple = await db.couple.findUnique({ where: { id: p.coupleId } });
  if (!couple || (couple.user1Id !== user.id && couple.user2Id !== user.id)) return { ok: false, error: "Пара не найдена — откройте приложение снова" };

  const active = await activeSubscription(couple.id);
  if (p.kind === "pack") {
    if (active) return { ok: false, error: "Набор уже входит в подписку" };
    const owned = await db.couplePack.findUnique({ where: { coupleId_packSlug: { coupleId: couple.id, packSlug: p.pack } } });
    return owned ? { ok: false, error: "Набор уже куплен" } : { ok: true };
  }
  // Защита от продлений: если подписка этого же плательщика истекает в ближайшие сутки — это продление
  if (active && !(active.payerUserId === user.id && active.paidUntil.getTime() - Date.now() < 86400_000)) {
    return { ok: false, error: "У вашей пары уже есть Premium" };
  }
  return { ok: true };
}

/** successful_payment: первая оплата создаёт подписку, продление двигает paid_until */
export async function handleSuccessfulPayment(from: TgFrom, sp: SuccessfulPayment) {
  const user = await db.user.findUnique({ where: { telegramId: BigInt(from.id) } });
  const p = parsePayload(sp.invoice_payload);
  if (!user || !p) {
    console.error("[billing] unknown payment", from.id, sp.invoice_payload, sp.telegram_payment_charge_id);
    return;
  }
  if (await db.payment.findUnique({ where: { chargeId: sp.telegram_payment_charge_id } })) return; // повторная доставка

  const amount = sp.total_amount;
  const charge = sp.telegram_payment_charge_id;

  if (p.kind === "sub" || p.kind === "wb") {
    // пара могла измениться между счётом и оплатой
    const couple =
      (await db.couple.findFirst({ where: { id: p.coupleId, OR: [{ user1Id: user.id }, { user2Id: user.id }] } })) ??
      (await db.couple.findFirst({ where: { OR: [{ user1Id: user.id }, { user2Id: user.id }] } }));
    const paidUntil = sp.subscription_expiration_date
      ? new Date(sp.subscription_expiration_date * 1000)
      : new Date(Date.now() + SUBSCRIPTION_PERIOD_SECONDS * 1000);

    const renewal = sp.is_recurring && !sp.is_first_recurring;
    if (renewal) {
      const sub = await db.subscription.findFirst({ where: { payerUserId: user.id }, orderBy: { paidUntil: "desc" } });
      if (sub) {
        await db.subscription.update({ where: { id: sub.id }, data: { paidUntil, status: sub.status === "expired" ? "active" : sub.status } });
        await db.payment.create({ data: { userId: user.id, coupleId: sub.coupleId, kind: "renewal", amountStars: amount, chargeId: charge, payload: sp.invoice_payload } });
        await track("renewal", { userId: user.id, coupleId: sub.coupleId, props: { amount } });
        return;
      }
    }
    await db.subscription.create({
      data: { coupleId: couple?.id ?? null, payerUserId: user.id, status: "active", priceStars: amount, paidUntil, chargeId: charge },
    });
    await db.payment.create({ data: { userId: user.id, coupleId: couple?.id ?? null, kind: p.kind === "wb" ? "winback" : "subscription", amountStars: amount, chargeId: charge, payload: sp.invoice_payload } });
    await track("purchase", { userId: user.id, coupleId: couple?.id, props: { kind: p.kind === "wb" ? "winback" : "subscription", amount } });
    if (p.kind === "wb") await track("reactivate", { userId: user.id, coupleId: couple?.id, props: { via: "winback" } });
    // Партнёру — радостная новость
    const partnerId = couple && (couple.user1Id === user.id ? couple.user2Id : couple.user1Id);
    const partner = partnerId ? await db.user.findUnique({ where: { id: partnerId } }) : null;
    if (partner) await notify(partner, `👑 ${esc(user.name || "Партнёр")} открыл(а) Premium для вас двоих — играйте во все игры!`, { button: { text: "Открыть игры" } });
    return;
  }

  if (p.kind === "gift") {
    const gift = await db.gift.update({ where: { id: p.giftId }, data: { paidAt: new Date(), chargeId: charge } });
    await db.payment.create({ data: { userId: user.id, kind: "gift", amountStars: amount, chargeId: charge, payload: sp.invoice_payload } });
    await track("purchase", { userId: user.id, props: { kind: "gift", amount } });
    await notify(
      user,
      `🎁 Подарок готов! Перешлите эту ссылку паре, которой дарите Premium на 30 дней:\n${miniAppLink(`gift_${gift.code}`)}`,
      { button: { text: "Открыть подарок", startParam: `gift_${gift.code}` } },
    );
    return;
  }

  if (p.kind !== "pack") return;
  await db.couplePack.create({ data: { coupleId: p.coupleId, buyerUserId: user.id, packSlug: p.pack, chargeId: charge } }).catch(() => null);
  await db.payment.create({ data: { userId: user.id, coupleId: p.coupleId, kind: "pack", amountStars: amount, chargeId: charge, payload: sp.invoice_payload } });
  await track("purchase", { userId: user.id, coupleId: p.coupleId, props: { kind: "pack", pack: p.pack, amount } });
}

/** Отключить / включить автопродление: editUserStarSubscription. Premium работает до конца периода. */
export async function setAutoRenew(user: User, coupleId: string, enabled: boolean) {
  const sub = await activeSubscription(coupleId);
  if (!sub) throw new Error("Активной подписки нет");
  if (sub.payerUserId !== user.id) throw new Error("Управлять подпиской может тот, кто её оплатил");
  const bot = getBot();
  if (bot) await bot.api.editUserStarSubscription(Number(user.telegramId), sub.chargeId, !enabled);
  else if (!isDev) throw new Error("Бот не настроен");
  const updated = await db.subscription.update({
    where: { id: sub.id },
    data: enabled ? { status: "active", canceledAt: null } : { status: "canceled", canceledAt: new Date() },
  });
  await track(enabled ? "reactivate" : "cancel", { userId: user.id, coupleId, props: { via: "profile" } });
  return updated;
}

/** Возврат: refundStarPayment по charge_id. Возврат первого/текущего платежа подписки выключает Premium. */
export async function refundPayment(paymentId: string) {
  const pay = await db.payment.findUnique({ where: { id: paymentId }, include: { user: true } });
  if (!pay) throw new Error("Платёж не найден");
  if (pay.refundedAt) throw new Error("Уже возвращён");
  const bot = getBot();
  if (bot) await bot.api.refundStarPayment(Number(pay.user.telegramId), pay.chargeId);
  else if (!isDev) throw new Error("Бот не настроен");
  await db.payment.update({ where: { id: pay.id }, data: { refundedAt: new Date() } });

  if (["subscription", "winback", "renewal"].includes(pay.kind)) {
    const sub = await db.subscription.findFirst({ where: { payerUserId: pay.userId, status: { in: ["active", "canceled"] } }, orderBy: { paidUntil: "desc" } });
    if (sub) await db.subscription.update({ where: { id: sub.id }, data: { status: "expired", paidUntil: new Date(), canceledAt: sub.canceledAt ?? new Date() } });
  }
  if (pay.kind === "pack") await db.couplePack.deleteMany({ where: { chargeId: pay.chargeId } });
  if (pay.kind === "gift") {
    const g = await db.gift.findUnique({ where: { chargeId: pay.chargeId } });
    if (g?.redeemedCoupleId) await db.couple.update({ where: { id: g.redeemedCoupleId }, data: { giftUntil: new Date() } }).catch(() => null);
  }
  await track("refund", { userId: pay.userId, coupleId: pay.coupleId, props: { kind: pay.kind, amount: pay.amountStars } });
}

export async function redeemGift(code: string, coupleId: string) {
  const gift = await db.gift.findUnique({ where: { code } });
  if (!gift || !gift.paidAt) throw new Error("Подарок не найден");
  if (gift.redeemedAt) throw new Error(gift.redeemedCoupleId === coupleId ? "Вы уже получили этот подарок" : "Подарок уже активирован");
  const couple = await db.couple.findUniqueOrThrow({ where: { id: coupleId } });
  const from = couple.giftUntil && couple.giftUntil > new Date() ? couple.giftUntil : new Date();
  const until = new Date(from.getTime() + SUBSCRIPTION_PERIOD_SECONDS * 1000);
  await db.$transaction([
    db.gift.update({ where: { id: gift.id }, data: { redeemedAt: new Date(), redeemedCoupleId: coupleId } }),
    db.couple.update({ where: { id: coupleId }, data: { giftUntil: until } }),
  ]);
  return until;
}

/** Только для разработки без бота: имитирует успешную оплату dev-счёта */
export async function devPay(user: User, link: string) {
  if (!isDev || env.hasRealBot) throw new Error("dev only");
  const [, payload, amount] = link.match(/^dev-invoice:(.+):(\d+)$/) ?? [];
  if (!payload) throw new Error("bad link");
  const pre = await handlePreCheckout(Number(user.telegramId), payload);
  if (!pre.ok) throw new Error(pre.error);
  const isSub = payload.startsWith("sub:") || payload.startsWith("wb:");
  await handleSuccessfulPayment({ id: Number(user.telegramId), is_bot: false, first_name: user.name }, {
    currency: "XTR",
    total_amount: Number(amount),
    invoice_payload: payload,
    telegram_payment_charge_id: `dev_${randomBytes(6).toString("hex")}`,
    provider_payment_charge_id: "",
    ...(isSub && { is_recurring: true, is_first_recurring: true, subscription_expiration_date: Math.floor(Date.now() / 1000) + SUBSCRIPTION_PERIOD_SECONDS }),
  } as SuccessfulPayment);
}
