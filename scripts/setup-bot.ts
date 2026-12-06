/**
 * Настройка бота: webhook с secret_token, Menu Button → Mini App, команды.
 *   npm run bot:setup
 * Нужны BOT_TOKEN, WEBHOOK_SECRET, NEXT_PUBLIC_SITE_URL (https). TELEGRAM_TEST_ENV=true — тестовое окружение.
 */
import { Api } from "grammy";

const token = process.env.BOT_TOKEN;
const secret = process.env.WEBHOOK_SECRET;
const site = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");

function die(msg: string): never {
  console.error(`✖ ${msg}`);
  process.exit(1);
}
if (!token) die("BOT_TOKEN не задан");
if (!secret || !/^[A-Za-z0-9_-]{16,256}$/.test(secret)) die("WEBHOOK_SECRET: 16–256 символов A-Z a-z 0-9 _ - (openssl rand -hex 32)");
if (!site.startsWith("https://")) die("NEXT_PUBLIC_SITE_URL должен быть https:// — Telegram не открывает Mini App и не шлёт webhook по http");

async function main() {
  const api = new Api(token!, { environment: process.env.TELEGRAM_TEST_ENV === "true" ? "test" : "prod" });
  const me = await api.getMe();
  console.log(`Бот: @${me.username}`);

  await api.setWebhook(`${site}/api/telegram/webhook`, {
    secret_token: secret,
    allowed_updates: ["message", "pre_checkout_query", "my_chat_member", "callback_query"],
    drop_pending_updates: false,
  });
  console.log(`✔ webhook → ${site}/api/telegram/webhook`);

  await api.setChatMenuButton({ menu_button: { type: "web_app", text: "Открыть игры", web_app: { url: `${site}/app` } } });
  console.log(`✔ Menu Button «Открыть игры» → ${site}/app`);

  await api.setMyCommands([
    { command: "start", description: "Открыть игры для пары" },
    { command: "premium", description: "Premium и подписка" },
    { command: "help", description: "Поддержка" },
    { command: "paysupport", description: "Вопросы об оплате и возвратах" },
  ]);
  await api.setMyDescription("Вопросы и мини-игры для пар: отвечайте каждый со своего телефона и смотрите, где совпали. Бесплатно: стартовые игры и новая «Игра дня» каждый день.");
  await api.setMyShortDescription("Вопросы и мини-игры для пар 💞");
  console.log("✔ команды и описание");

  const info = await api.getWebhookInfo();
  if (info.last_error_message) console.warn(`⚠ последняя ошибка webhook: ${info.last_error_message}`);
  if (process.env.BOT_USERNAME && process.env.BOT_USERNAME.replace(/^@/, "") !== me.username) {
    console.warn(`⚠ BOT_USERNAME=${process.env.BOT_USERNAME}, а токен от @${me.username}`);
  }
  console.log(`\nMini App: https://t.me/${me.username}/${process.env.APP_SHORT_NAME || "<APP_SHORT_NAME>"}`);
}

main().catch((e) => die(e instanceof Error ? e.message : String(e)));
