import { Logo } from "../ui/Logo";
import { FormatCarousel } from "../FormatCarousel";
import { Badge } from "../ui/Badge";
import { OpenInTelegramButton } from "../landing/OpenInTelegram";

/** Mini App открыт в обычном браузере — показываем веб-лендинг с кнопкой «Открыть в Telegram» */
export function NotInTelegram() {
  return (
    <div className="flex flex-col items-center gap-6 py-6 text-center">
      <Logo />
      <Badge>Онлайн · для двоих</Badge>
      <h1 className="h1">Вопросы и игры <span className="text-accent-gradient">для пар</span></h1>
      <p className="max-w-md text-[17px] leading-relaxed text-muted">
        Приложение работает внутри Telegram: каждый отвечает со своего телефона — а потом вы смотрите, где совпали.
      </p>
      <OpenInTelegramButton size="lg" className="min-w-[260px]">Открыть в Telegram</OpenInTelegramButton>
      <div className="w-full overflow-x-clip pt-2"><FormatCarousel /></div>
    </div>
  );
}
