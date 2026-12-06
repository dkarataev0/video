"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { ShareInvite, shareInviteLink } from "@/components/ShareInvite";
import { ScreenTitle } from "@/components/tma/Screens";
import { useMainButton } from "@/components/tma/BottomButtons";
import { useSession } from "@/components/tma/Session";

export default function InvitePage() {
  const { boot } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (boot.couple.partner) router.replace("/app");
  }, [boot.couple.partner, router]);
  useMainButton({ text: "Пригласить", onClick: () => shareInviteLink(boot.couple.inviteLink), shine: true });
  return (
    <div className="flex flex-col items-center pt-4">
      <ScreenTitle emoji="letter" title="Пригласите партнёра" sub="Отправьте ссылку в Telegram — как только партнёр откроет её, вы окажетесь в одной паре, а этот экран обновится сам." />
      <div className="mt-6 w-full max-w-sm"><ShareInvite link={boot.couple.inviteLink} code={boot.couple.inviteCode} /></div>
    </div>
  );
}
