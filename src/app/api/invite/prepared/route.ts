import { fail, json, withAuth } from "@/lib/server/api";
import { getBot } from "@/lib/server/bot";
import { miniAppLink, SITE_URL } from "@/lib/server/env";
import { APP_NAME } from "@/lib/catalog";

/** Карточка-приглашение для WebApp.shareMessage: savePreparedInlineMessage с картинкой и кнопкой «Играть» */
export const POST = withAuth(async (_req, { user, couple }) => {
  const bot = getBot();
  if (!bot) return fail("Бот не настроен", 503);
  const link = miniAppLink(`inv_${couple.inviteCode}`);
  const msg = await bot.api.savePreparedInlineMessage(
    Number(user.telegramId),
    {
      type: "photo",
      id: `inv_${couple.inviteCode}`.slice(0, 64),
      photo_url: `${SITE_URL}/invite-card.jpg`,
      thumbnail_url: `${SITE_URL}/invite-card.jpg`,
      caption: `${user.name || "Я"} зовёт тебя играть вдвоём в «${APP_NAME}» 💞 Отвечаем каждый со своего телефона и смотрим, где совпали!`,
      reply_markup: { inline_keyboard: [[{ text: "Играть", url: link }]] },
    },
    { allow_user_chats: true, allow_bot_chats: false, allow_group_chats: true, allow_channel_chats: false },
  );
  return json({ id: msg.id });
});
