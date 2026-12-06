import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/server/users";
import { Logo } from "@/components/ui/Logo";
import { Avatar } from "@/components/ui/Avatar";
import { LiveRefresh } from "@/components/app/LiveRefresh";

export const metadata: Metadata = { title: "Игры", robots: { index: false, follow: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[560px] flex-col px-4 sm:px-5">
      <header className="sticky top-0 z-30 -mx-4 flex h-16 items-center justify-between bg-white/80 px-4 backdrop-blur-md sm:-mx-5 sm:px-5">
        <Logo href="/app" />
        <Link href="/app/profile" aria-label="Профиль" className="rounded-full">
          <Avatar avatar={user.avatar} name={user.name} size={40} ring="#FFE3EF" />
        </Link>
      </header>
      <LiveRefresh />
      <main className="flex-1 pb-16">{children}</main>
    </div>
  );
}
