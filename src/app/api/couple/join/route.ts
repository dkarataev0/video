import { fail, json, withAuth } from "@/lib/server/api";
import { joinCouple } from "@/lib/server/users";
import { notify, esc } from "@/lib/server/notify";
import { db } from "@/lib/server/db";

export const POST = withAuth(async (req, { user }) => {
  const body = await req.json().catch(() => ({}));
  const code = typeof body.code === "string" ? body.code : "";
  if (!code) return fail("Нет кода приглашения");
  const r = await joinCouple(user.id, code);
  if (!r.ok) return fail(r.error);
  const c = await db.couple.findUnique({ where: { id: r.coupleId }, include: { user1: true } });
  if (c && c.user1Id !== user.id) {
    await notify(c.user1, `💞 ${esc(user.name || "Партнёр")} принял(а) приглашение! У вас 3 дня Premium в подарок — начните со Стартера.`, { button: { text: "Играть" } });
  }
  return json(r);
});
