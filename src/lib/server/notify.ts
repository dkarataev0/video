import "server-only";
import { InlineKeyboard } from "grammy";
import type { User } from "@prisma/client";
import { db } from "./db";
import { getBot } from "./bot";
import { miniAppLink } from "./env";

type Opts = { button?: { text: string; startParam?: string; url?: string }; dedupe?: { kind: string; ref: string } };

export const esc = (s: string) => s.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]!);

/** Сообщение от бота. Шлём только тем, кто разрешил боту писать (allows_write_to_pm / requestWriteAccess / /start). */
export async function notify(user: Pick<User, "id" | "telegramId" | "allowsWriteToPm">, html: string, o: Opts = {}) {
  if (!user.allowsWriteToPm) return { sent: false, reason: "no_write_access" as const };
  if (o.dedupe) {
    try {
      await db.notification.create({ data: { userId: user.id, kind: o.dedupe.kind, ref: o.dedupe.ref } });
    } catch {
      return { sent: false, reason: "duplicate" as const };
    }
  }
  const bot = getBot();
  if (!bot) {
    console.info("[notify:dev]", String(user.telegramId), html.replace(/<[^>]+>/g, ""));
    return { sent: true, dev: true };
  }
  const kb = o.button ? new InlineKeyboard().url(o.button.text, o.button.url ?? miniAppLink(o.button.startParam)) : undefined;
  try {
    await bot.api.sendMessage(Number(user.telegramId), html, { parse_mode: "HTML", reply_markup: kb, link_preview_options: { is_disabled: true } });
    return { sent: true };
  } catch (e) {
    const code = (e as { error_code?: number }).error_code;
    if (code === 403) await db.user.update({ where: { id: user.id }, data: { allowsWriteToPm: false } });
    if (o.dedupe) await db.notification.deleteMany({ where: { userId: user.id, kind: o.dedupe.kind, ref: o.dedupe.ref } });
    console.error("[notify]", e);
    return { sent: false, reason: "send_failed" as const };
  }
}
