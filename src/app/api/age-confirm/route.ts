import { db } from "@/lib/server/db";
import { json, withAuth } from "@/lib/server/api";

export const POST = withAuth(async (_req, { user }) => {
  await db.user.update({ where: { id: user.id }, data: { ageConfirmedAt: new Date() } });
  return json({ ok: true });
});
