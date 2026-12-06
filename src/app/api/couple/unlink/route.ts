import { json, withAuth } from "@/lib/server/api";
import { unlinkCouple } from "@/lib/server/users";

export const POST = withAuth(async (_req, { user }) => {
  await unlinkCouple(user.id);
  return json({ ok: true });
});
