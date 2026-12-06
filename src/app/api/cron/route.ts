import { runCron } from "@/lib/server/cron";
import { env } from "@/lib/server/env";

/** Запускать раз в час: Authorization: Bearer <WEBHOOK_SECRET> (Vercel Cron, GitHub Actions, crontab + curl) */
async function handle(req: Request) {
  const auth = req.headers.get("authorization");
  if (!env.webhookSecret || auth !== `Bearer ${env.webhookSecret}`) return new Response("unauthorized", { status: 401 });
  return Response.json(await runCron());
}
export const GET = handle;
export const POST = handle;
