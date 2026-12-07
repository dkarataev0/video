import "server-only";
import type { Couple, User } from "@prisma/client";
import { db } from "./db";
import { inviteCode } from "./crypto";
import type { TgUser } from "./tma";
import { track } from "./events";
import { getConfig } from "./config";

const isUniqueError = (e: unknown, field?: string) => {
  const err = e as { code?: string; meta?: { target?: unknown } };
  return err?.code === "P2002" && (!field || JSON.stringify(err.meta?.target ?? "").includes(field));
};

/**
 * Пара для нового пользователя. Первые запросы Mini App идут параллельно (bootstrap, live…),
 * поэтому гонка «пару уже создал соседний запрос» — норма: тогда возвращаем существующую.
 */
export async function createCoupleFor(userId: string) {
  for (let i = 0; ; i++) {
    try {
      return await db.couple.create({ data: { user1Id: userId, inviteCode: inviteCode() } });
    } catch (e) {
      if (isUniqueError(e, "user1_id")) {
        const existing = await db.couple.findUnique({ where: { user1Id: userId } });
        if (existing) return existing;
      }
      if (i >= 4) throw e;
    }
  }
}

/** Находит или создаёт пользователя по telegram_id из проверенного initData (безопасно при параллельных запросах) */
export async function upsertTelegramUser(tg: TgUser): Promise<User> {
  const telegramId = BigInt(tg.id);
  const name = [tg.first_name, tg.last_name].filter(Boolean).join(" ").slice(0, 40);
  let existing = await db.user.findUnique({ where: { telegramId } });
  if (!existing) {
    try {
      const user = await db.user.create({
        data: {
          telegramId,
          username: tg.username ?? null,
          languageCode: tg.language_code ?? null,
          name: tg.first_name?.slice(0, 40) || name,
          avatar: tg.photo_url || null,
          allowsWriteToPm: !!tg.allows_write_to_pm,
        },
      });
      await createCoupleFor(user.id);
      return user;
    } catch (e) {
      if (!isUniqueError(e)) throw e;
      existing = await db.user.findUnique({ where: { telegramId } });
      if (!existing) throw e;
    }
  }
  const patch: Partial<User> = {};
  if ((tg.username ?? null) !== existing.username) patch.username = tg.username ?? null;
  if ((tg.language_code ?? null) !== existing.languageCode) patch.languageCode = tg.language_code ?? null;
  if (tg.allows_write_to_pm && !existing.allowsWriteToPm) patch.allowsWriteToPm = true;
  if (!existing.avatar && tg.photo_url) patch.avatar = tg.photo_url;
  return Object.keys(patch).length ? db.user.update({ where: { id: existing.id }, data: patch }) : existing;
}

export type CoupleView = Couple & { partner: User | null };

export async function getCouple(userId: string): Promise<CoupleView> {
  let c = await db.couple.findFirst({
    where: { OR: [{ user1Id: userId }, { user2Id: userId }] },
    include: { user1: true, user2: true },
  });
  if (!c) {
    await createCoupleFor(userId);
    c = await db.couple.findFirst({ where: { user1Id: userId }, include: { user1: true, user2: true } });
  }
  const { user1, user2, ...rest } = c!;
  return { ...rest, partner: user1.id === userId ? user2 : user1 };
}

export type JoinResult = { ok: true; coupleId: string } | { ok: false; error: string };

export async function joinCouple(userId: string, rawCode: string): Promise<JoinResult> {
  const code = rawCode.trim().toUpperCase();
  const target = await db.couple.findUnique({ where: { inviteCode: code } });
  if (!target) return { ok: false, error: "Приглашение не найдено" };
  if (target.user1Id === userId || target.user2Id === userId) return { ok: true, coupleId: target.id };
  if (target.user2Id) return { ok: false, error: "У этой пары уже есть второй участник" };

  const mine = await db.couple.findFirst({ where: { OR: [{ user1Id: userId }, { user2Id: userId }] } });
  if (mine?.user2Id) return { ok: false, error: "Сначала выйдите из текущей пары в профиле" };

  const { trialDays } = await getConfig();
  const trialUntil = new Date(Date.now() + trialDays * 86400_000);
  await db.$transaction(async (tx) => {
    if (mine) {
      // Подписку и наборы, купленные до пары, переносим в новую пару
      await tx.subscription.updateMany({ where: { coupleId: mine.id }, data: { coupleId: target.id } });
      await tx.couplePack.updateMany({ where: { coupleId: mine.id }, data: { coupleId: target.id } }).catch(() => null);
      await tx.couple.delete({ where: { id: mine.id } });
    }
    await tx.couple.update({
      where: { id: target.id },
      data: { user2Id: userId, pairedAt: new Date(), trialUntil: target.trialUntil ?? trialUntil },
    });
  });
  await track("partner_joined", { userId, coupleId: target.id });
  if (!target.trialUntil) await track("trial_started", { userId, coupleId: target.id, props: { days: trialDays } });
  return { ok: true, coupleId: target.id };
}

/** Выход из пары: ответы и медиа пары удаляются; подписка и наборы остаются у того, кто платил */
export async function unlinkCouple(userId: string) {
  const c = await db.couple.findFirst({ where: { OR: [{ user1Id: userId }, { user2Id: userId }] } });
  if (!c || !c.user2Id) return;
  const ids = [c.user1Id, c.user2Id];
  const [subs, packs] = await Promise.all([
    db.subscription.findMany({ where: { coupleId: c.id } }),
    db.couplePack.findMany({ where: { coupleId: c.id } }),
  ]);
  await db.couple.delete({ where: { id: c.id } });
  const fresh = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, (await createCoupleFor(id)).id] as const)));
  for (const s of subs) await db.subscription.update({ where: { id: s.id }, data: { coupleId: fresh[s.payerUserId] ?? null } });
  for (const p of packs) {
    if (fresh[p.buyerUserId]) {
      const { id: _id, ...rest } = p;
      void _id;
      await db.couplePack.create({ data: { ...rest, coupleId: fresh[p.buyerUserId] } }).catch(() => null);
    }
  }
}
