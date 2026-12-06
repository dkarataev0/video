import { z } from "zod";
import { db } from "@/lib/server/db";
import { fail, json, withAuth } from "@/lib/server/api";
import { track } from "@/lib/server/events";
import { AVATAR_EMOJIS, CATEGORIES } from "@/lib/catalog";

const Body = z.object({
  name: z.string().trim().min(1).max(40).optional(),
  avatar: z.string().max(512).nullable().optional(),
  topics: z.array(z.string()).max(20).optional(),
  onboarded: z.literal(true).optional(),
  allowsWriteToPm: z.literal(true).optional(),
});

export const POST = withAuth(async (req, { user, couple, init }) => {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail("Проверьте данные");
  const { name, avatar, topics, onboarded, allowsWriteToPm } = parsed.data;

  if (avatar) {
    const ok =
      (avatar.startsWith("emoji:") && AVATAR_EMOJIS.includes(avatar.slice(6))) ||
      (avatar.startsWith("media:") && (await db.media.count({ where: { id: avatar.slice(6), ownerId: user.id, coupleId: null } })) > 0) ||
      avatar === init.user.photo_url; // фото из Telegram (из проверенного initData)
    if (!ok) return fail("Некорректный аватар");
  }
  const valid = new Set(CATEGORIES.map((c) => c.slug));
  const updated = await db.user.update({
    where: { id: user.id },
    data: {
      ...(name !== undefined && { name }),
      ...(avatar !== undefined && { avatar }),
      ...(topics !== undefined && { topics: topics.filter((t) => valid.has(t)) }),
      ...(onboarded && !user.onboardedAt && { onboardedAt: new Date() }),
      ...(allowsWriteToPm && { allowsWriteToPm: true }),
    },
  });
  if (onboarded && !user.onboardedAt) await track("onboarding_done", { userId: user.id, coupleId: couple.id });
  return json({ ok: true, user: { name: updated.name, avatar: updated.avatar, topics: updated.topics } });
});
