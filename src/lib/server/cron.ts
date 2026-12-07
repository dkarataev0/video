import "server-only";
import { db } from "./db";
import { notify, esc } from "./notify";
import { dayKey, gameOfDay, RENEWAL_GRACE_MS } from "./premium";
import { getConfig } from "./config";
import { activeSubscription } from "./billing";
import { APP_NAME } from "@/lib/catalog";

const DAY = 86400_000;

/** Запускать раз в час: истечение подписок, напоминания, возврат ушедших, «Вопрос дня» */
export async function runCron(now = new Date()) {
  const report: Record<string, number> = {};

  // 1. Продление не пришло к subscription_expiration_date → expired (пройденные игры и результаты остаются)
  // (для включённого автопродления — с запасом RENEWAL_GRACE_MS на доставку successful_payment)
  const expired = await db.subscription.updateMany({
    where: {
      OR: [
        { status: "active", paidUntil: { lt: new Date(now.getTime() - RENEWAL_GRACE_MS) } },
        { status: "canceled", paidUntil: { lt: now } },
      ],
    },
    data: { status: "expired" },
  });
  report.expired = expired.count;

  // 2. За 3 дня до списания
  const soon = await db.subscription.findMany({
    where: { status: "active", paidUntil: { gt: new Date(now.getTime() + 2 * DAY), lte: new Date(now.getTime() + 3 * DAY) } },
    include: { payer: true },
  });
  report.renewReminders = 0;
  for (const s of soon) {
    if (s.renewReminderAt?.getTime() === s.paidUntil.getTime()) continue;
    const r = await notify(s.payer, `🔔 Через 3 дня продлим Premium за ${s.priceStars} ⭐. Отключить автопродление можно в профиле в один тап.`, {
      button: { text: "Управлять подпиской", startParam: "subscription" },
      dedupe: { kind: "renew_reminder", ref: s.paidUntil.toISOString() },
    });
    await db.subscription.update({ where: { id: s.id }, data: { renewReminderAt: s.paidUntil } });
    if (r.sent) report.renewReminders++;
  }

  // 3. Пробный Premium: напоминание за день до конца
  const trials = await db.couple.findMany({
    where: { trialReminderSent: false, trialUntil: { gt: now, lte: new Date(now.getTime() + DAY) } },
    include: { user1: true, user2: true },
  });
  report.trialReminders = 0;
  for (const c of trials) {
    await db.couple.update({ where: { id: c.id }, data: { trialReminderSent: true } });
    if (await activeSubscription(c.id)) continue;
    for (const u of [c.user1, c.user2]) {
      if (!u) continue;
      const r = await notify(u, `⏳ Завтра закончится пробный Premium. Стартер и «Игра дня» останутся бесплатными, а чтобы сохранить все игры — оформите Premium для пары.`, {
        button: { text: "Оставить Premium", startParam: "premium" },
      });
      if (r.sent) report.trialReminders++;
    }
  }

  // 4. Через 7 дней после окончания — предложение вернуться по сниженной цене
  const { winbackPriceStars } = await getConfig();
  const lapsed = await db.subscription.findMany({
    where: { status: "expired", winbackSentAt: null, paidUntil: { lt: new Date(now.getTime() - 7 * DAY), gt: new Date(now.getTime() - 30 * DAY) } },
    include: { payer: true },
  });
  report.winback = 0;
  for (const s of lapsed) {
    await db.subscription.update({ where: { id: s.id }, data: { winbackSentAt: now } });
    if (s.coupleId && (await activeSubscription(s.coupleId))) continue;
    const r = await notify(s.payer, `💞 Скучаем по вашим ответам! Вернитесь в Premium за ${winbackPriceStars} ⭐ в месяц — специально для вас.`, {
      button: { text: "Вернуться", startParam: "winback" },
    });
    if (r.sent) report.winback++;
  }

  // 5. «Вопрос дня» + серия (с 10:00 по Москве)
  report.daily = 0;
  const mskHour = (now.getUTCHours() + 3) % 24;
  const daily = mskHour >= 10 ? await gameOfDay(now) : null;
  if (daily) {
    const q = await db.question.findFirst({ where: { gameId: daily.id }, orderBy: { order: "asc" } });
    const couples = await db.couple.findMany({ where: { user2Id: { not: null } }, include: { user1: true, user2: true } });
    const today = dayKey(now);
    const yesterday = dayKey(new Date(now.getTime() - DAY));
    for (const c of couples) {
      const streakDay = c.streakDate?.toISOString().slice(0, 10);
      const streak = streakDay === today || streakDay === yesterday ? c.streakDays : 0;
      const streakLine = streak > 0 ? `\n🔥 Ваша серия: ${streak} ${streak === 1 ? "день" : streak < 5 ? "дня" : "дней"} подряд — не прерывайте!` : "";
      for (const u of [c.user1, c.user2]) {
        if (!u) continue;
        const r = await notify(u, `☀️ <b>Вопрос дня</b>\n${esc(q?.text ?? daily.title)}\n\nСегодня «${esc(daily.title)}» бесплатно в ${APP_NAME}.${streakLine}`, {
          button: { text: "Ответить", startParam: `game_${daily.id}` },
          dedupe: { kind: "daily", ref: today },
        });
        if (r.sent) report.daily++;
      }
    }
  }
  return report;
}
