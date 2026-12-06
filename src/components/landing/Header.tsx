import { Logo } from "../ui/Logo";
import { TELEGRAM_APP_URL } from "./OpenInTelegram";

export function Header() {
  return (
    <header className="sticky top-0 z-30 bg-white/75 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
        <Logo />
        <a href={TELEGRAM_APP_URL} className="inline-flex h-11 items-center rounded-full bg-soft px-5 text-[15px] font-extrabold text-ink">
          Открыть в Telegram
        </a>
      </div>
    </header>
  );
}
