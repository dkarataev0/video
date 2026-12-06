import { db } from "@/lib/server/db";
import { withAuth } from "@/lib/server/api";

/** Медиа отдаём только владельцу и партнёру (клиент запрашивает с заголовком tma и показывает blob) */
export const GET = withAuth<{ params: Promise<{ id: string }> }>(async (_req, { user, couple }, ctx) => {
  const { id } = await ctx.params;
  const media = await db.media.findUnique({ where: { id } });
  if (!media) return new Response("not found", { status: 404 });
  const allowed =
    media.ownerId === user.id || (media.coupleId ? media.coupleId === couple.id : media.ownerId === couple.partner?.id);
  if (!allowed) return new Response("forbidden", { status: 403 });
  return new Response(new Uint8Array(media.data), {
    headers: { "Content-Type": media.mime, "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" },
  });
});
