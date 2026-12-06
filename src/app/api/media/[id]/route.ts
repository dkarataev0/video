import { db } from "@/lib/server/db";
import { apiAuth } from "@/lib/server/api";

/** Отдаём медиа только владельцу и его партнёру */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const a = await apiAuth();
  if (!a) return new Response("unauthorized", { status: 401 });
  const media = await db.media.findUnique({ where: { id } });
  if (!media) return new Response("not found", { status: 404 });
  const partnerId = a.couple.partner?.id;
  const allowed =
    media.ownerId === a.user.id ||
    (media.coupleId ? media.coupleId === a.couple.id : media.ownerId === partnerId);
  if (!allowed) return new Response("forbidden", { status: 403 });
  return new Response(new Uint8Array(media.data), {
    headers: {
      "Content-Type": media.mime,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
