import { db } from "@/lib/server/db";
import { withAuth } from "@/lib/server/api";

// поток закрывается сам через ~55 с, клиент переподключается
export const maxDuration = 60;

/**
 * Realtime для пары (Server-Sent Events). Клиент читает поток через fetch() — так можно передать
 * заголовок Authorization: tma <initData> (EventSource заголовки не поддерживает).
 */
export const GET = withAuth(async (req, { user }) => {
  const enc = new TextEncoder();
  const fingerprint = async () => {
    const c = await db.couple.findFirst({ where: { OR: [{ user1Id: user.id }, { user2Id: user.id }] }, select: { id: true, user2Id: true, streakDays: true } });
    if (!c) return "none";
    const [agg, subs] = await Promise.all([
      db.answer.aggregate({ where: { coupleId: c.id }, _count: true, _max: { updatedAt: true } }),
      db.subscription.aggregate({ where: { coupleId: c.id }, _max: { updatedAt: true } }),
    ]);
    return `${c.id}|${c.user2Id}|${c.streakDays}|${agg._count}|${agg._max.updatedAt?.getTime() ?? 0}|${subs._max.updatedAt?.getTime() ?? 0}`;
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
      send(`event: ready\ndata: 1\n\n`);
      const started = Date.now();
      let ticks = 0;
      timer = setInterval(async () => {
        if (closed) return;
        if (Date.now() - started > 55_000) return close();
        try {
          const now = await fingerprint();
          if (now !== last) { last = now; send(`event: update\ndata: ${Date.now()}\n\n`); }
          else if (++ticks % 7 === 0) send(`: ping\n\n`);
        } catch { close(); }
      }, 2000);
      req.signal.addEventListener("abort", close);
    },
    cancel() { closed = true; clearInterval(timer); },
  });
  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" },
  });
});
