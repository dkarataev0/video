import { db } from "@/lib/server/db";
import { fail, json, withAuth } from "@/lib/server/api";
import { person } from "@/lib/server/views";

/** Кто приглашает — для экрана «[Имя] приглашает тебя играть вдвоём» */
export const GET = withAuth(async (req, { user, couple }) => {
  const code = new URL(req.url).searchParams.get("code")?.toUpperCase() ?? "";
  const target = await db.couple.findUnique({ where: { inviteCode: code }, include: { user1: true } });
  if (!target) return fail("Приглашение не найдено", 404);
  return json({
    inviter: person(target.user1),
    self: target.user1Id === user.id,
    alreadyPaired: target.id === couple.id && !!couple.partner,
    full: !!target.user2Id && target.id !== couple.id,
    youHavePartner: !!couple.partner && target.id !== couple.id,
  });
});
