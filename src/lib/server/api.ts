import "server-only";
import { NextResponse } from "next/server";
import { initDataFromRequest, type InitData } from "./tma";
import { upsertTelegramUser, getCouple } from "./users";
import { env } from "./env";

export const json = (data: unknown, status = 200) =>
  new NextResponse(JSON.stringify(data, (_k, v) => (typeof v === "bigint" ? v.toString() : v)), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
export const fail = (error: string, status = 400) => json({ error }, status);

/**
 * Авторизация каждого запроса к API: заголовок `Authorization: tma <initData>`.
 * Подпись проверяется на сервере; initDataUnsafe клиента не используется.
 */
export async function apiAuth(req: Request) {
  const init = initDataFromRequest(req);
  if (!init) return null;
  const user = await upsertTelegramUser(init.user);
  const couple = await getCouple(user.id);
  return { user, couple, init, isAdmin: env.adminIds.includes(String(init.user.id)) };
}

export type Authed = NonNullable<Awaited<ReturnType<typeof apiAuth>>> & { init: InitData };

/** Обёртка обработчика: 401 без валидной подписи */
export function withAuth<C = unknown>(handler: (req: Request, a: Authed, ctx: C) => Promise<Response>) {
  return async (req: Request, ctx: C) => {
    const a = await apiAuth(req);
    if (!a) return fail("unauthorized", 401);
    return handler(req, a, ctx);
  };
}
