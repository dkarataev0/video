import { db } from "@/lib/server/db";
import { fail, json, withAuth } from "@/lib/server/api";
import { getConfig } from "@/lib/server/config";
import { FUNNEL } from "@/lib/server/events";

/** Дашборд: конверсия в оплату, доля продлений, отток по месяцам, доход на пару */
export const GET = withAuth(async (_req, { isAdmin }) => {
  if (!isAdmin) return fail("forbidden", 403);
  const now = new Date();
  const [couples, paired, payments, subs, cfg] = await Promise.all([
    db.couple.count(),
    db.couple.count({ where: { user2Id: { not: null } } }),
    db.payment.findMany({ orderBy: { createdAt: "desc" }, include: { user: { select: { name: true, username: true } } } }),
    db.subscription.findMany(),
    getConfig(),
  ]);
  const live = payments.filter((p) => !p.refundedAt);
  const revenue = live.reduce((s, p) => s + p.amountStars, 0);
  const payingCouples = new Set(live.filter((p) => p.coupleId).map((p) => p.coupleId)).size;

  // Доля продлений: среди подписок старше 30 дней — у скольких было хотя бы одно продление
  const renewedPayers = new Set(live.filter((p) => p.kind === "renewal").map((p) => p.userId));
  const matured = subs.filter((s) => now.getTime() - s.createdAt.getTime() > 30 * 86400_000);
  const renewalRate = matured.length ? matured.filter((s) => renewedPayers.has(s.payerUserId)).length / matured.length : null;

  // Отток по месяцам: истекло за месяц / активных на начало месяца
  const churn = Array.from({ length: 6 }, (_, i) => {
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (5 - i), 1));
    const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    const activeAtStart = subs.filter((s) => s.createdAt < start && s.paidUntil >= start).length;
    const churned = subs.filter((s) => s.status === "expired" && s.paidUntil >= start && s.paidUntil < end).length;
    const started = subs.filter((s) => s.createdAt >= start && s.createdAt < end).length;
    return { month: start.toISOString().slice(0, 7), activeAtStart, started, churned, rate: activeAtStart ? churned / activeAtStart : null };
  });

  const since = new Date(now.getTime() - 30 * 86400_000);
  const funnelRows = await db.event.groupBy({ by: ["name"], where: { createdAt: { gte: since } }, _count: true });
  const funnel = FUNNEL.map((name) => ({ name, count: funnelRows.find((r) => r.name === name)?._count ?? 0 }));

  return json({
    couples, paired, payingCouples,
    conversion: paired ? payingCouples / paired : null,
    renewalRate,
    revenueStars: revenue,
    arpuStars: paired ? revenue / paired : null,
    arppuStars: payingCouples ? revenue / payingCouples : null,
    activeSubscriptions: subs.filter((s) => s.status !== "expired" && s.paidUntil > now).length,
    canceledSubscriptions: subs.filter((s) => s.status === "canceled" && s.paidUntil > now).length,
    churn,
    funnel,
    config: cfg,
    payments: payments.slice(0, 50).map((p) => ({ id: p.id, kind: p.kind, amount: p.amountStars, at: p.createdAt, refunded: !!p.refundedAt, user: p.user.username ? `@${p.user.username}` : p.user.name, chargeId: p.chargeId })),
  });
});
