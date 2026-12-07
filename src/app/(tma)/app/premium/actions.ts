"use client";
import { api, isDevMock } from "@/lib/tg/api";
import { alertDialog, cloud, haptic, openInvoice, openUrl, popup } from "@/lib/tg/webapp";
import { invalidate } from "@/lib/tg/hooks";
import { ymGoal } from "@/components/Metrika";

export type BuyKind = "subscription" | "winback" | "gift" | "pack";
type InvoiceRes = { link: string; price: number; giftId?: string };

/**
 * Счёт в Stars: сервер делает createInvoiceLink, клиент открывает WebApp.openInvoice.
 * В development без бота сервер отдаёт dev-invoice:… — имитируем оплату.
 */
export async function buy(kind: BuyKind, pack?: string): Promise<{ status: "paid" | "cancelled" | "failed" | "pending"; giftId?: string }> {
  if (!(await acceptTerms(kind))) return { status: "cancelled" };
  let inv: InvoiceRes;
  try {
    inv = await api<InvoiceRes>("/api/premium/invoice", { method: "POST", json: { kind, pack } });
  } catch (e) {
    await alertDialog((e as Error).message);
    return { status: "failed" };
  }
  let status: "paid" | "cancelled" | "failed" | "pending";
  if (inv.link.startsWith("dev-invoice:")) {
    const id = await popup({ title: "Тестовая оплата", message: `Dev-режим без бота: оплатить ${inv.price} ⭐?`, buttons: [{ id: "pay", type: "default", text: "Оплатить" }, { type: "cancel" }] });
    if (id !== "pay") return { status: "cancelled" };
    await api("/api/premium/dev-pay", { method: "POST", json: { link: inv.link } });
    status = "paid";
  } else if (isDevMock()) {
    await alertDialog("Оплата Stars работает только внутри Telegram.");
    return { status: "failed" };
  } else {
    status = await openInvoice(inv.link);
  }
  if (status === "paid") {
    haptic.success();
    ymGoal("purchase", { kind, price: inv.price });
    invalidate("/api/");
  } else if (status === "failed") haptic.error();
  return { status, giftId: inv.giftId };
}

/** «Попросить партнёра»: бот присылает второму партнёру ссылку на оплату */
export async function askPartner(partnerName: string) {
  try {
    const r = await api<{ sent: boolean; reason?: string }>("/api/premium/ask-partner", { method: "POST" });
    if (r.sent) {
      haptic.success();
      ymGoal("ask_partner");
      await alertDialog(`Отправили ${partnerName} ссылку на оплату в Telegram 💌`);
    } else {
      await alertDialog(`${partnerName} ещё не разрешил(а) сообщения от бота. Попросите открыть приложение — и бот сможет писать.`);
    }
  } catch (e) {
    await alertDialog((e as Error).message);
  }
}

const TERMS_KEY = "terms_ok_v1";

/**
 * Правила Telegram для продаж за Stars: пользователь подтверждает, что прочитал условия, до покупки.
 * Спрашиваем один раз (флаг в CloudStorage).
 */
async function acceptTerms(kind: BuyKind): Promise<boolean> {
  if ((await cloud.get(TERMS_KEY)) === "1") return true;
  const sub = kind === "subscription" || kind === "winback";
  const id = await popup({
    title: "Перед оплатой",
    message:
      (sub ? "Подписка продлевается автоматически каждые 30 дней, отключить можно в профиле. " : "") +
      "Оплачивая, вы принимаете оферту. Вопросы об оплате — команда /paysupport в нашем боте: поддержка Telegram с этими покупками не помогает.",
    buttons: [{ id: "accept", type: "default", text: "Принимаю" }, { id: "offer", type: "default", text: "Оферта" }, { type: "cancel" }],
  });
  if (id === "offer") {
    openUrl(`${location.origin}/legal/offer`);
    return false;
  }
  if (id !== "accept") return false;
  await cloud.set(TERMS_KEY, "1");
  return true;
}
