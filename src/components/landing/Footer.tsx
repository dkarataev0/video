import Link from "next/link";
import { Logo } from "../ui/Logo";
import { APP_NAME } from "@/lib/catalog";

const SUPPORT = process.env.NEXT_PUBLIC_SUPPORT_TELEGRAM || "vdvoem_support";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-line bg-white/70">
      <div className="mx-auto flex max-w-5xl flex-col gap-5 px-5 py-10 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-2">
          <Logo />
          <p className="text-sm text-muted">Вопросы и мини-игры, чтобы узнавать друг друга каждый день.</p>
        </div>
        <nav aria-label="Нижнее меню" className="flex flex-wrap gap-x-6 gap-y-2 text-[15px] font-bold">
          <a href={`https://t.me/${SUPPORT}`} target="_blank" rel="noopener noreferrer" className="text-ink hover:text-accent">Поддержка</a>
          <Link href="/legal/offer" className="text-ink hover:text-accent">Оферта</Link>
          <Link href="/legal/privacy" className="text-ink hover:text-accent">Политика</Link>
        </nav>
      </div>
      <p className="pb-8 text-center text-xs text-muted">© {new Date().getFullYear()} {APP_NAME}. 3D-эмодзи — Microsoft Fluent Emoji (MIT).</p>
    </footer>
  );
}
