import { z } from "zod";
import { db } from "@/lib/server/db";
import { apiAuth, fail, json } from "@/lib/server/api";
import { AVATAR_EMOJIS, CATEGORIES } from "@/lib/catalog";

const Body = z.object({
  name: z.string().trim().min(1).max(40).optional(),
  avatar: z.string().max(64).nullable().optional(),
  topics: z.array(z.string()).max(20).optional(),
});

export async function GET() {
  const a = await apiAuth();
  if (!a) return fail("unauthorized", 401);
  const { user, couple } = a;
  return json({
    user: { id: user.id, name: user.name, avatar: user.avatar, topics: user.topics },
    couple: { inviteCode: couple.inviteCode, partner: couple.partner ? { name: couple.partner.name, avatar: couple.partner.avatar } : null },
  });
}

export async function POST(req: Request) {
  const a = await apiAuth();
  if (!a) return fail("unauthorized", 401);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("Проверьте данные");
  const { name, avatar, topics } = parsed.data;

  if (avatar) {
    const ok =
      (avatar.startsWith("emoji:") && AVATAR_EMOJIS.includes(avatar.slice(6))) ||
      (avatar.startsWith("media:") && (await db.media.count({ where: { id: avatar.slice(6), ownerId: a.user.id, coupleId: null } })) > 0);
    if (!ok) return fail("Некорректный аватар");
  }
  const valid = new Set(CATEGORIES.map((c) => c.slug));
  const user = await db.user.update({
    where: { id: a.user.id },
    data: {
      ...(name !== undefined && { name }),
      ...(avatar !== undefined && { avatar }),
      ...(topics !== undefined && { topics: topics.filter((t) => valid.has(t)) }),
    },
  });
  return json({ ok: true, user: { name: user.name, avatar: user.avatar, topics: user.topics } });
}
