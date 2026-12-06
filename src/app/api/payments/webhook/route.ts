import { syncPayment, yookassaEnabled } from "@/lib/server/payments";

/**
 * HTTP-уведомления ЮKassa. Тело не подписано, поэтому ему не доверяем:
 * берём только id платежа и перепроверяем статус через API ЮKassa.
 */
export async function POST(req: Request) {
  if (!yookassaEnabled()) return new Response("disabled", { status: 404 });
  const body = await req.json().catch(() => null);
  const id = body?.object?.id;
  if (typeof id === "string" && /^[\w-]{10,64}$/.test(id)) {
    await syncPayment(id).catch((e) => console.error("[yookassa] webhook", e));
  }
  return new Response("ok");
}
