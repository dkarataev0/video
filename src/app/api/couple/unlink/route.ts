import { apiAuth, fail, json } from "@/lib/server/api";
import { unlinkCouple } from "@/lib/server/users";

export async function POST() {
  const a = await apiAuth();
  if (!a) return fail("unauthorized", 401);
  await unlinkCouple(a.user.id);
  return json({ ok: true });
}
