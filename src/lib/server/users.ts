import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Couple, User } from "@prisma/client";
import { db } from "./db";
import { inviteCode } from "./crypto";
import { getSessionUserId, setSession, INVITE_COOKIE } from "./session";

export type Provider = "vk" | "yandex" | "telegram" | "dev";
const FIELD: Record<Exclude<Provider, "dev">, "vkId" | "yandexId" | "telegramId"> = {
  vk: "vkId",
  yandex: "yandexId",
  telegram: "telegramId",
};

export async function createCoupleFor(userId: string) {
  for (let i = 0; i < 5; i++) {
    try {
      return await db.couple.create({ data: { user1Id: userId, inviteCode: inviteCode() } });
    } catch (e) {
      if (i === 4) throw e;
    }
  }
  throw new Error("unreachable");
}

/** Находит/создаёт пользователя по аккаунту провайдера, ставит сессию и применяет отложенное приглашение. */
export async function signIn(p: { provider: Provider; providerId?: string; name?: string; avatar?: string | null }) {
  const currentId = await getSessionUserId();
  let user: User | null = null;

  if (p.provider !== "dev" && p.providerId) {
    const field = FIELD[p.provider];
    user = await db.user.findUnique({ where: { [field]: p.providerId } as never });
    // Уже вошёл другим способом — привязываем новый аккаунт к текущему профилю
    if (!user && currentId) {
      user = await db.user.update({ where: { id: currentId }, data: { [field]: p.providerId } }).catch(() => null);
    }
    if (!user) {
      user = await db.user.create({
        data: { [field]: p.providerId, name: (p.name || "").slice(0, 40), avatar: p.avatar || null },
      });
    } else if (!user.avatar && p.avatar) {
      user = await db.user.update({ where: { id: user.id }, data: { avatar: p.avatar } });
    }
  } else {
    user = await db.user.create({ data: { name: (p.name || "").slice(0, 40) } });
  }

  const hasCouple = await db.couple.findFirst({ where: { OR: [{ user1Id: user.id }, { user2Id: user.id }] } });
  if (!hasCouple) await createCoupleFor(user.id);

  await setSession(user.id);

  const jar = await cookies();
  const pending = jar.get(INVITE_COOKIE)?.value;
  if (pending) {
    jar.delete(INVITE_COOKIE);
    await joinCouple(user.id, pending).catch(() => null);
  }
  return user;
}

export type CoupleView = Couple & { partner: User | null };

export async function getCouple(userId: string): Promise<CoupleView | null> {
  const c = await db.couple.findFirst({
    where: { OR: [{ user1Id: userId }, { user2Id: userId }] },
    include: { user1: true, user2: true },
  });
  if (!c) return null;
  const partner = c.user1Id === userId ? c.user2 : c.user1;
  const { user1: _u1, user2: _u2, ...rest } = c;
  void _u1; void _u2;
  return { ...rest, partner };
}

export async function getCurrentUser() {
  const id = await getSessionUserId();
  if (!id) return null;
  return db.user.findUnique({ where: { id } });
}

/** Для страниц /app: пользователь + пара (создаётся, если её почему-то нет). */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/onboarding?step=login");
  let couple = await getCouple(user.id);
  if (!couple) {
    await createCoupleFor(user.id);
    couple = await getCouple(user.id);
  }
  return { user, couple: couple! };
}

export type JoinResult = { ok: true; coupleId: string } | { ok: false; error: string };

export async function joinCouple(userId: string, rawCode: string): Promise<JoinResult> {
  const code = rawCode.trim().toUpperCase();
  const target = await db.couple.findUnique({ where: { inviteCode: code } });
  if (!target) return { ok: false, error: "Приглашение не найдено" };
  if (target.user1Id === userId || target.user2Id === userId) return { ok: true, coupleId: target.id };
  if (target.user2Id) return { ok: false, error: "У этой пары уже есть второй участник" };

  const mine = await db.couple.findFirst({ where: { OR: [{ user1Id: userId }, { user2Id: userId }] } });
  if (mine?.user2Id) return { ok: false, error: "Сначала отвяжите текущего партнёра в профиле" };

  await db.$transaction(async (tx) => {
    if (mine) await tx.couple.delete({ where: { id: mine.id } });
    await tx.couple.update({ where: { id: target.id }, data: { user2Id: userId, pairedAt: new Date() } });
  });
  return { ok: true, coupleId: target.id };
}

/** Отвязка: пара удаляется вместе с ответами и медиа, оба получают новые пустые пары. */
export async function unlinkCouple(userId: string) {
  const c = await db.couple.findFirst({ where: { OR: [{ user1Id: userId }, { user2Id: userId }] } });
  if (!c || !c.user2Id) return;
  const ids = [c.user1Id, c.user2Id];
  await db.couple.delete({ where: { id: c.id } });
  for (const id of ids) await createCoupleFor(id);
}
