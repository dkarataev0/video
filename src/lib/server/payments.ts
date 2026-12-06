import "server-only";
import { randomUUID } from "node:crypto";
import { db } from "./db";
import { env, SITE_URL } from "./env";
import { PLANS, type PlanId, APP_NAME } from "@/lib/catalog";

const API = "https://api.yookassa.ru/v3";
export const yookassaEnabled = () => !!(env.yookassaShopId && env.yookassaSecret);
const auth = () => "Basic " + Buffer.from(`${env.yookassaShopId}:${env.yookassaSecret}`).toString("base64");

type YkPayment = {
  id: string;
  status: "pending" | "waiting_for_capture" | "succeeded" | "canceled";
  paid: boolean;
  amount: { value: string; currency: string };
  confirmation?: { type: string; confirmation_url?: string };
  metadata?: Record<string, string>;
};

/** Разовый платёж без сохранения карты (save_payment_method: false) — автопродления нет */
export async function createPayment(userId: string, plan: PlanId) {
  const p = PLANS[plan];
  const sub = await db.subscription.create({ data: { userId, plan, amount: p.price } });

  if (!yookassaEnabled()) {
    if (!env.allowDevLogin) throw new Error("ЮKassa не настроена");
    // dev-режим: сразу «оплачено»
    await activate(sub.id);
    return { confirmationUrl: `${SITE_URL}/app/premium?paid=1` };
  }

  const res = await fetch(`${API}/payments`, {
    method: "POST",
    headers: { Authorization: auth(), "Idempotence-Key": randomUUID(), "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: { value: p.price.toFixed(2), currency: "RUB" },
      capture: true,
      save_payment_method: false,
      confirmation: { type: "redirect", return_url: `${SITE_URL}/app/premium?paid=1` },
      description: `${APP_NAME} Premium — ${p.title}, без автопродления`,
      metadata: { subscriptionId: sub.id, userId, plan },
    }),
  });
  const pay = (await res.json()) as YkPayment;
  if (!res.ok || !pay.confirmation?.confirmation_url) {
    await db.subscription.update({ where: { id: sub.id }, data: { status: "canceled" } });
    console.error("[yookassa] create", pay);
    throw new Error("Не удалось создать платёж");
  }
  await db.subscription.update({ where: { id: sub.id }, data: { paymentId: pay.id } });
  return { confirmationUrl: pay.confirmation.confirmation_url };
}

export async function fetchPayment(id: string) {
  const res = await fetch(`${API}/payments/${encodeURIComponent(id)}`, { headers: { Authorization: auth() }, cache: "no-store" });
  if (!res.ok) return null;
  return (await res.json()) as YkPayment;
}

/** Активирует подписку: срок продлевается от конца текущего Premium (или от сейчас) */
export async function activate(subscriptionId: string) {
  return db.$transaction(async (tx) => {
    const sub = await tx.subscription.findUnique({ where: { id: subscriptionId } });
    if (!sub || sub.status === "succeeded") return sub;
    const active = await tx.subscription.findFirst({
      where: { userId: sub.userId, status: "succeeded", paidUntil: { gt: new Date() } },
      orderBy: { paidUntil: "desc" },
    });
    const from = active?.paidUntil ?? new Date();
    const until = new Date(from);
    until.setMonth(until.getMonth() + PLANS[sub.plan as PlanId].months);
    return tx.subscription.update({ where: { id: sub.id }, data: { status: "succeeded", paidUntil: until } });
  });
}

/** Сверка статуса платежа с ЮKassa (вебхук + проверка при возврате на сайт) */
export async function syncPayment(paymentId: string) {
  const sub = await db.subscription.findUnique({ where: { paymentId } });
  if (!sub || sub.status !== "pending") return sub;
  const pay = await fetchPayment(paymentId);
  if (!pay) return sub;
  if (pay.status === "succeeded" && pay.paid && Number(pay.amount.value) >= sub.amount) return activate(sub.id);
  if (pay.status === "canceled") return db.subscription.update({ where: { id: sub.id }, data: { status: "canceled" } });
  return sub;
}

export async function syncPendingFor(userId: string) {
  if (!yookassaEnabled()) return;
  const pending = await db.subscription.findMany({
    where: { userId, status: "pending", paymentId: { not: null }, createdAt: { gt: new Date(Date.now() - 86400_000) } },
  });
  await Promise.all(pending.map((s) => syncPayment(s.paymentId!)));
}
