import { test, after } from "node:test";
import assert from "node:assert/strict";
import type { SuccessfulPayment } from "grammy/types";
import { db } from "@/lib/server/db";
import { upsertTelegramUser, getCouple, joinCouple } from "@/lib/server/users";
import { getPremium, gameAccess, gameOfDay, RENEWAL_GRACE_MS } from "@/lib/server/premium";
import {
  createSubscriptionInvoice, createPackInvoice, createGiftInvoice, handlePreCheckout, handleSuccessfulPayment,
  setAutoRenew, refundPayment, redeemGift, parsePayload,
} from "@/lib/server/billing";
import { runCron } from "@/lib/server/cron";

after(() => db.$disconnect());

const base = 700_000_000 + Math.floor(Math.random() * 90_000_000);
let n = 0;
const tgUser = (name: string) => ({ id: base + n++, first_name: name, allows_write_to_pm: true });
const payloadOf = (link: string) => link.match(/^dev-invoice:(.+):(\d+)$/)![1];
const charge = () => `test_${base}_${n++}_${Math.random().toString(36).slice(2, 8)}`;
const pay = (from: { id: number; first_name: string }, payload: string, amount: number, extra: Partial<SuccessfulPayment> = {}) =>
  handleSuccessfulPayment({ ...from, is_bot: false }, {
    currency: "XTR", total_amount: amount, invoice_payload: payload, telegram_payment_charge_id: charge(), provider_payment_charge_id: "", ...extra,
  } as SuccessfulPayment);

async function pair() {
  const ta = tgUser("Аня"), tb = tgUser("Макс");
  const a = await upsertTelegramUser(ta);
  const b = await upsertTelegramUser(tb);
  const ca = await getCouple(a.id);
  const j = await joinCouple(b.id, ca.inviteCode);
  assert.ok(j.ok);
  return { ta, tb, a, b, couple: await getCouple(a.id) };
}

test("пробного периода нет: после присоединения партнёра Premium не активен", async () => {
  const { couple } = await pair();
  assert.equal(couple.trialUntil, null);
  let p = await getPremium(couple);
  assert.equal(p.active, false);
  assert.equal(p.source, null);
  // старое значение trial_until в базе доступа не даёт
  await db.couple.update({ where: { id: couple.id }, data: { trialUntil: new Date(Date.now() + 3 * 86400_000) } });
  p = await getPremium(await getCouple(couple.user1Id));
  assert.equal(p.active, false);
});

test("18+: «Разогрев» (2 вопроса) бесплатный, остальные 18+ игры — по оплате; в «Игру дня» 18+ не попадает", async () => {
  const { couple } = await pair();
  const p = await getPremium(couple);
  const adult = await db.game.findMany({ where: { category: { isAdult: true } }, include: { category: true, _count: { select: { questions: true } } } });
  const free = adult.filter((g) => g.isFree);
  assert.deepEqual(free.map((g) => [g.slug, g._count.questions]), [["adult-warmup", 2]]);
  assert.equal(adult.reduce((n, g) => n + g._count.questions, 0), 25);
  for (const g of adult) assert.equal(gameAccess(g, p, null), g.isFree ? "free" : "locked", g.slug);
  for (let d = 0; d < 60; d++) {
    const daily = await gameOfDay(new Date(Date.UTC(2027, 0, 1 + d, 12)));
    assert.ok(daily && !adult.some((g) => g.id === daily.id));
  }
});

test("подписка: счёт → pre_checkout → первая оплата → продление → отмена → истечение", async () => {
  const { ta, tb, a, b, couple } = await pair();

  const inv = await createSubscriptionInvoice(b, couple, "sub");
  const payload = payloadOf(inv.link);
  assert.deepEqual(parsePayload(payload), { kind: "sub", coupleId: couple.id, userId: b.id });
  assert.deepEqual(await handlePreCheckout(tb.id, payload), { ok: true });
  // чужой пользователь не может оплатить счёт, выставленный другому
  assert.equal((await handlePreCheckout(ta.id, payload)).ok, false);
  assert.equal((await handlePreCheckout(tb.id, "garbage")).ok, false);

  const exp1 = Math.floor(Date.now() / 1000) + 30 * 86400;
  await pay(tb, payload, inv.price, { is_recurring: true, is_first_recurring: true, subscription_expiration_date: exp1 });
  let sub = await db.subscription.findFirstOrThrow({ where: { coupleId: couple.id } });
  assert.equal(sub.status, "active");
  assert.equal(sub.payerUserId, b.id);
  assert.equal(sub.paidUntil.getTime(), exp1 * 1000);
  const first = await db.payment.findFirstOrThrow({ where: { userId: b.id } });
  assert.equal(first.kind, "subscription");
  assert.equal(first.chargeId, sub.chargeId, "id первого платежа хранится в подписке (для editUserStarSubscription)");

  // Premium у обоих
  assert.equal((await getPremium(await getCouple(a.id))).source, "subscription");
  // Повторная доставка того же платежа не дублирует
  await handleSuccessfulPayment({ ...tb, is_bot: false }, { currency: "XTR", total_amount: inv.price, invoice_payload: payload, telegram_payment_charge_id: first.chargeId, provider_payment_charge_id: "", is_recurring: true, is_first_recurring: true, subscription_expiration_date: exp1 } as SuccessfulPayment);
  assert.equal(await db.payment.count({ where: { userId: b.id } }), 1);

  // Второй счёт на подписку не выставляется, второй партнёр не может оплатить параллельно
  await assert.rejects(createSubscriptionInvoice(a, couple, "sub"), /уже есть подписка/);
  assert.equal((await handlePreCheckout(ta.id, `sub:${couple.id}:${a.id}`)).ok, false);

  // Продление: is_recurring, новый charge_id, paid_until = subscription_expiration_date
  const exp2 = exp1 + 30 * 86400;
  await pay(tb, payload, inv.price, { is_recurring: true, subscription_expiration_date: exp2 });
  sub = await db.subscription.findUniqueOrThrow({ where: { id: sub.id } });
  assert.equal(sub.paidUntil.getTime(), exp2 * 1000);
  assert.equal(await db.payment.count({ where: { userId: b.id, kind: "renewal" } }), 1);
  assert.equal(await db.subscription.count({ where: { coupleId: couple.id } }), 1);

  // Отменить может только плательщик
  await assert.rejects(setAutoRenew(a, couple.id, false), /тот, кто её оплатил/);
  sub = await setAutoRenew(b, couple.id, false);
  assert.equal(sub.status, "canceled");
  assert.ok(sub.canceledAt);
  assert.equal((await getPremium(await getCouple(couple.user1Id))).active, true, "после отмены Premium работает до конца периода");
  sub = await setAutoRenew(b, couple.id, true);
  assert.equal(sub.status, "active");
  assert.equal(sub.canceledAt, null);

  // Продление не пришло: в пределах льготных часов Premium ещё работает, потом cron → expired
  await db.subscription.update({ where: { id: sub.id }, data: { paidUntil: new Date(Date.now() - 60_000) } });
  await runCron();
  assert.equal((await db.subscription.findUniqueOrThrow({ where: { id: sub.id } })).status, "active");
  assert.equal((await getPremium(await getCouple(couple.user1Id))).active, true);
  await db.subscription.update({ where: { id: sub.id }, data: { paidUntil: new Date(Date.now() - RENEWAL_GRACE_MS - 60_000) } });
  await runCron();
  assert.equal((await db.subscription.findUniqueOrThrow({ where: { id: sub.id } })).status, "expired");
  assert.equal((await getPremium(await getCouple(couple.user1Id))).active, false);

  // Поздно пришедшее продление восстанавливает подписку
  const exp3 = Math.floor(Date.now() / 1000) + 30 * 86400;
  await pay(tb, payload, inv.price, { is_recurring: true, subscription_expiration_date: exp3 });
  sub = await db.subscription.findUniqueOrThrow({ where: { id: sub.id } });
  assert.equal(sub.status, "active");
  assert.equal((await getPremium(await getCouple(couple.user1Id))).active, true);
});

test("отменённая подписка истекает ровно в paid_until; winback-счёт по сниженной цене", async () => {
  const { tb, b, couple } = await pair();
  const inv = await createSubscriptionInvoice(b, couple, "sub");
  await pay(tb, payloadOf(inv.link), inv.price, { is_recurring: true, is_first_recurring: true, subscription_expiration_date: Math.floor(Date.now() / 1000) + 86400 });
  await setAutoRenew(b, couple.id, false);
  const sub = await db.subscription.findFirstOrThrow({ where: { coupleId: couple.id } });
  await db.subscription.update({ where: { id: sub.id }, data: { paidUntil: new Date(Date.now() - 60_000) } });
  await runCron();
  assert.equal((await db.subscription.findUniqueOrThrow({ where: { id: sub.id } })).status, "expired");

  const wb = await createSubscriptionInvoice(b, couple, "wb");
  assert.ok(wb.price < inv.price, `winback ${wb.price} < ${inv.price}`);
  assert.ok(payloadOf(wb.link).startsWith("wb:"));
  await pay(tb, payloadOf(wb.link), wb.price, { is_recurring: true, is_first_recurring: true, subscription_expiration_date: Math.floor(Date.now() / 1000) + 30 * 86400 });
  assert.equal((await getPremium(await getCouple(couple.user1Id))).source, "subscription");
  assert.equal(await db.event.count({ where: { coupleId: couple.id, name: "reactivate" } }), 1);
});

test("возврат выключает доступ, оплаченный этим платежом", async () => {
  const { tb, b, couple } = await pair();
  const inv = await createSubscriptionInvoice(b, couple, "sub");
  await pay(tb, payloadOf(inv.link), inv.price, { is_recurring: true, is_first_recurring: true, subscription_expiration_date: Math.floor(Date.now() / 1000) + 30 * 86400 });
  const payment = await db.payment.findFirstOrThrow({ where: { userId: b.id } });
  await refundPayment(payment.id);
  assert.ok((await db.payment.findUniqueOrThrow({ where: { id: payment.id } })).refundedAt);
  assert.equal((await getPremium(await getCouple(couple.user1Id))).active, false);
  await assert.rejects(refundPayment(payment.id), /Уже возвращён/);
  assert.equal(await db.event.count({ where: { coupleId: couple.id, name: "refund" } }), 1);
});

test("набор открывает только свои игры; входит в подписку", async () => {
  const { ta, a, couple } = await pair();
  const inv = await createPackInvoice(a, couple, "travel");
  const payload = payloadOf(inv.link);
  assert.deepEqual(await handlePreCheckout(ta.id, payload), { ok: true });
  await pay(ta, payload, inv.price);
  const p = await getPremium(await getCouple(a.id));
  assert.equal(p.active, false);
  assert.deepEqual(p.packs, ["travel"]);
  const travel = await db.game.findFirstOrThrow({ where: { isFree: false, category: { slug: "travel" } }, include: { category: true } });
  const other = await db.game.findFirstOrThrow({ where: { isFree: false, category: { slug: { notIn: ["travel"] } } }, include: { category: true } });
  assert.equal(gameAccess(travel, p, null), "pack");
  assert.equal(gameAccess(other, p, null), "locked");
  assert.equal(gameAccess(other, p, other.id), "daily", "игра дня открыта всем");
  await assert.rejects(createPackInvoice(a, couple, "travel"), /уже куплен/);
});

test("подарок: оплата без автопродления → активация другой парой на 30 дней", async () => {
  const buyer = await pair();
  const receiver = await pair();
  const inv = await createGiftInvoice(buyer.a);
  const payload = payloadOf(inv.link);
  assert.deepEqual(await handlePreCheckout(buyer.ta.id, payload), { ok: true });
  await pay(buyer.ta, payload, inv.price);
  const gift = await db.gift.findUniqueOrThrow({ where: { id: inv.giftId } });
  assert.ok(gift.paidAt);
  assert.equal((await handlePreCheckout(buyer.ta.id, payload)).ok, false, "оплаченный подарок нельзя оплатить второй раз");

  const until = await redeemGift(gift.code, receiver.couple.id);
  const days = (until.getTime() - Date.now()) / 86400_000;
  assert.ok(days > 29.9 && days < 30.1);
  const p = await getPremium(await getCouple(receiver.a.id));
  assert.equal(p.source, "gift");
  assert.equal(p.subscription, null, "подарок не создаёт подписку с автопродлением");
  await assert.rejects(redeemGift(gift.code, buyer.couple.id), /уже активирован/);
});

test("первый запуск: параллельные запросы не падают на создании пользователя и пары", async () => {
  const tg = tgUser("Параллельный");
  const users = await Promise.all(Array.from({ length: 6 }, () => upsertTelegramUser(tg)));
  assert.equal(new Set(users.map((u) => u.id)).size, 1);
  const couples = await Promise.all(users.map((u) => getCouple(u.id)));
  assert.equal(new Set(couples.map((c) => c.id)).size, 1);
  assert.equal(await db.user.count({ where: { telegramId: BigInt(tg.id) } }), 1);
});
