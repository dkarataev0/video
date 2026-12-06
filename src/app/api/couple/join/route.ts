import { apiAuth, fail, json } from "@/lib/server/api";
import { joinCouple } from "@/lib/server/users";

export async function POST(req: Request) {
  const a = await apiAuth();
  if (!a) return fail("unauthorized", 401);
  const body = await req.json().catch(() => ({}));
  const code = typeof body.code === "string" ? body.code : "";
  if (!code) return fail("Введите код");
  const r = await joinCouple(a.user.id, code);
  return r.ok ? json(r) : fail(r.error);
}
