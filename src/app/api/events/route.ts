import { db } from "@/lib/server/db";
import { apiAuth } from "@/lib/server/api";

/**
 * Realtime для пары: Server-Sent Events. Сервер раз в 2 с проверяет «отпечаток» состояния пары
 * (партнёр, количество и время последних ответов) и шлёт event: update при изменении.
 * Работает на любом хостинге без отдельного pub/sub; соединение живёт ~55 с, EventSource переподключается сам.
 */
export async function GET(req: Request) {
  const a = await apiAuth();
  if (!a) return new Response("unauthorized", { status: 401 });
  const userId = a.user.id;
  const enc = new TextEncoder();

  const fingerprint = async () => {
    const c = await db.couple.findFirst({ where: { OR: [{ user1Id: userId }, { user2Id: userId }] }, select: { id: true, user1Id: true, user2Id: true } });
    if (!c) return "none";
    const agg = await db.answer.aggregate({ where: { coupleId: c.id }, _count: true, _max: { updatedAt: true } });
    return `${c.id}|${c.user1Id}|${c.user2Id}|${agg._count}|${agg._max.updatedAt?.getTime() ?? 0}`;
  };

  let timer: ReturnType<typeof setInterval> | undefined;
  let closed = false;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (s: string) => { if (!closed) controller.enqueue(enc.encode(s)); };
      const close = () => {
        if (closed) return;
        closed = true;
        clearInterval(timer);
        try { controller.close(); } catch {}
      };
      let last = await fingerprint();
      send(`retry: 3000\nevent: ready\ndata: ${Date.now()}\n\n`);
      const started = Date.now();
      let ticks = 0;
      timer = setInterval(async () => {
        if (closed) return;
        if (Date.now() - started > 55_000) return close();
        try {
          const now = await fingerprint();
          if (now !== last) {
            last = now;
            send(`event: update\ndata: ${Date.now()}\n\n`);
          } else if (++ticks % 7 === 0) {
            send(`: ping\n\n`);
          }
        } catch {
          close();
        }
      }, 2000);
      req.signal.addEventListener("abort", close);
    },
    cancel() {
      closed = true;
      clearInterval(timer);
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
