import "server-only";
import { Bot, InlineKeyboard } from "grammy";
import { env, miniAppLink, SITE_URL } from "./env";
import { upsertTelegramUser } from "./users";
import { handlePreCheckout, handleSuccessfulPayment } from "./billing";
import { db } from "./db";
import { APP_NAME } from "@/lib/catalog";

let bot: Bot | null = null;

/** Бот на grammY. Без BOT_TOKEN (разработка) — null, уведомления только логируются. */
export function getBot(): Bot | null {
  if (!env.hasRealBot) return null;
  if (bot) return bot;
  // TELEGRAM_TEST_ENV=true — тестовое окружение Telegram (бесплатные Stars для проверки оплат)
  const b = new Bot(env.botToken, { client: { environment: process.env.TELEGRAM_TEST_ENV === "true" ? "test" : "prod" } });

  b.command("start", async (ctx) => {
    if (ctx.from) {
      const u = await upsertTelegramUser({ ...ctx.from, allows_write_to_pm: true });
      if (!u.allowsWriteToPm) await db.user.update({ where: { id: u.id }, data: { allowsWriteToPm: true } });
    }
    const payload = ctx.match?.trim();
    const kb = payload
      ? new InlineKeyboard().url("Открыть игры", miniAppLink(payload))
      : new InlineKeyboard().webApp("Открыть игры", `${SITE_URL}/app`);
    await ctx.reply(
      `Привет! Это «${APP_NAME}» — вопросы и мини-игры для пар 💞\n\nКаждый отвечает со своего телефона, а потом вы вместе смотрите, где совпали. Стартер и «Игра дня» — бесплатно.`,
      { reply_markup: kb },
    );
  });

  b.command("premium", (ctx) =>
    ctx.reply("Premium для пары: все игры и темы для вас двоих. Платит один — играете оба. Автопродление каждые 30 дней, отключается в профиле в один тап.", {
      reply_markup: new InlineKeyboard().url("Premium и подписка", miniAppLink("subscription")),
    }),
  );

  // Требования Telegram к продаже цифровых товаров за Stars: /paysupport, /support, /terms
  const support = `@${process.env.NEXT_PUBLIC_SUPPORT_TELEGRAM || "vdvoem_support"}`;
  b.command(["help", "support", "paysupport"], (ctx) =>
    ctx.reply(
      `Поддержка: ${support}\n\n` +
        `• Отключить автопродление: Профиль → Подписка → «Отключить автопродление». Доступ сохранится до конца оплаченного периода.\n` +
        `• Возврат Stars и любые вопросы об оплате — напишите в поддержку, ответим в течение 24 часов.\n\n` +
        `Обратите внимание: поддержка Telegram и @BotSupport не помогают с покупками в этом боте — пишите нам.`,
      { reply_markup: new InlineKeyboard().url("Управлять подпиской", miniAppLink("subscription")) },
    ),
  );
  b.command("terms", (ctx) =>
    ctx.reply(
      `Условия использования и оплаты (оферта): ${SITE_URL}/legal/offer\nПолитика конфиденциальности: ${SITE_URL}/legal/privacy\n\n` +
        `Premium — подписка в Telegram Stars с автопродлением каждые 30 дней. Отключается в профиле в один тап.`,
      { link_preview_options: { is_disabled: true } },
    ),
  );

  b.on("pre_checkout_query", async (ctx) => {
    const q = ctx.preCheckoutQuery;
    const r = await handlePreCheckout(q.from.id, q.invoice_payload).catch((e) => {
      console.error("[bot] pre_checkout", e);
      return { ok: false as const, error: "Не удалось проверить платёж, попробуйте ещё раз" };
    });
    await ctx.answerPreCheckoutQuery(r.ok, r.ok ? undefined : { error_message: r.error });
  });

  b.on("message:successful_payment", async (ctx) => {
    await handleSuccessfulPayment(ctx.from!, ctx.message.successful_payment);
  });

  // Пользователь заблокировал бота — перестаём слать уведомления
  b.on("my_chat_member", async (ctx) => {
    const st = ctx.myChatMember.new_chat_member.status;
    await db.user.updateMany({
      where: { telegramId: BigInt(ctx.from.id) },
      data: { allowsWriteToPm: st !== "kicked" },
    });
  });

  b.catch((e) => console.error("[bot]", e.error));
  bot = b;
  return b;
}
