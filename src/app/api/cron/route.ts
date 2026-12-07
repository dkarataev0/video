import { runCron } from "@/lib/server/cron";
import { env } from "@/lib/server/env";

/**
 * Authorization: Bearer <WEBHOOK_SECRET> (crontab + curl, GitHub Actions) или Bearer <CRON_SECRET> (Vercel Cron).
 * Хватает и одного запуска в день (vercel.json): доступ считается по датам, крон лишь меняет статусы и шлёт напоминания.
 */
async function handle(req: Request) {
  const auth = req.headers.get("authorization");
  const ok = [env.webhookSecret, process.env.CRON_SECRET].some((s) => !!s && auth === `Bearer ${s}`);
  if (!ok) return new Response("unauthorized", { status: 401 });
  return Response.json(await runCron());
}
export const GET = handle;
export const POST = handle;
