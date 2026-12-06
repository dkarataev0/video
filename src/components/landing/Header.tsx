import Link from "next/link";
import { Logo } from "../ui/Logo";

export function Header() {
  return (
    <header className="sticky top-0 z-30 bg-white/75 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
        <Logo />
        <Link
          href="/login"
          prefetch={false}
          className="inline-flex h-10 items-center rounded-full bg-[#F3F0F6] px-5 text-[15px] font-extrabold text-ink transition hover:bg-[#ECE7F1]"
        >
          Войти
        </Link>
      </div>
    </header>
  );
}
