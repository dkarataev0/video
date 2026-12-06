import { isDev, env } from "@/lib/server/env";
import { signInitData } from "@/lib/server/tma";

/**
 * Мок initData для разработки вне Telegram — только при NODE_ENV=development.
 * /api/dev/init-data?uid=1&name=Аня&start=inv_ABC123
 */
export async function GET(req: Request) {
  if (!isDev) return new Response("not found", { status: 404 });
  const sp = new URL(req.url).searchParams;
  const uid = Number(sp.get("uid") || 1);
  const name = sp.get("name") || `Тест ${uid}`;
  const params: Record<string, string> = {
    auth_date: String(Math.floor(Date.now() / 1000)),
    query_id: `dev${uid}`,
    user: JSON.stringify({ id: 900000000 + uid, first_name: name, username: `dev_user_${uid}`, language_code: "ru", allows_write_to_pm: sp.get("write") !== "0", photo_url: "" }),
  };
  if (sp.get("start")) params.start_param = sp.get("start")!;
  const hash = signInitData(params, env.botToken);
  return Response.json({ initData: new URLSearchParams({ ...params, hash }).toString() });
}
