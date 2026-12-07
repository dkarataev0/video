import type { Api } from "grammy";

/** Общая настройка бота — для scripts/setup-bot.ts и /api/telegram/setup */
export async function setupBot(api: Api, site: string, secret: string) {
  const log: string[] = [];
  const me = await api.getMe();
  log.push(`Бот: @${me.username}`);
  await api.setWebhook(`${site}/api/telegram/webhook`, {
    secret_token: secret,
    allowed_updates: ["message", "pre_checkout_query", "my_chat_member", "callback_query"],
  });
  log.push(`webhook → ${site}/api/telegram/webhook`);
  await api.setChatMenuButton({ menu_button: { type: "web_app", text: "Открыть игры", web_app: { url: `${site}/app` } } });
  log.push(`Menu Button «Открыть игры» → ${site}/app`);
  await api.setMyCommands([
    { command: "start", description: "Открыть игры для пары" },
    { command: "premium", description: "Premium и подписка" },
    { command: "support", description: "Поддержка" },
    { command: "paysupport", description: "Вопросы об оплате и возвратах" },
    { command: "terms", description: "Условия и оферта" },
  ]);
  await api.setMyDescription("Вопросы и мини-игры для пар: отвечайте каждый со своего телефона и смотрите, где совпали. Бесплатно: стартовые игры и новая «Игра дня» каждый день.");
  await api.setMyShortDescription("Вопросы и мини-игры для пар 💞");
  log.push("команды и описание обновлены");
  const info = await api.getWebhookInfo();
  if (info.last_error_message) log.push(`последняя ошибка webhook: ${info.last_error_message}`);
  return { username: me.username, log };
}
