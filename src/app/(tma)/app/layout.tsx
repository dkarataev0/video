"use client";
import { useIsTelegram } from "@/components/tma/TelegramProvider";
import { SessionProvider } from "@/components/tma/Session";
import { Splash } from "@/components/tma/Screens";
import { NotInTelegram } from "@/components/tma/NotInTelegram";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const inTelegram = useIsTelegram();
  if (inTelegram === null) return <Splash />;
  if (!inTelegram) return <NotInTelegram />;
  return (
    <SessionProvider>
      <main className="flex flex-1 flex-col pb-6 pt-3">{children}</main>
    </SessionProvider>
  );
}
