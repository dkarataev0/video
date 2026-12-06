import { db } from "@/lib/server/db";
import { apiAuth, fail, json } from "@/lib/server/api";

export async function POST() {
  const a = await apiAuth();
  if (!a) return fail("unauthorized", 401);
  await db.user.update({ where: { id: a.user.id }, data: { ageConfirmedAt: new Date() } });
  return json({ ok: true });
}
