import { db } from "@/lib/server/db";
import { fail, json, withAuth } from "@/lib/server/api";
import { track } from "@/lib/server/events";

const CLIENT_EVENTS = new Set(["paywall_shown", "invite_shared", "share_message"]);

export const POST = withAuth(async (req, { user, couple }) => {
  const { name, props } = await req.json().catch(() => ({}));
  if (!CLIENT_EVENTS.has(name)) return fail("unknown event");
  if (name === "paywall_shown" && !user.paywallShownAt) await db.user.update({ where: { id: user.id }, data: { paywallShownAt: new Date() } });
  await track(name, { userId: user.id, coupleId: couple.id, props: props && typeof props === "object" ? props : undefined });
  return json({ ok: true });
});
