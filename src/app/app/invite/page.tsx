import { redirect } from "next/navigation";
import { requireUser } from "@/lib/server/users";
import { SITE_URL } from "@/lib/server/env";
import { ShareInvite } from "@/components/ShareInvite";
import { Emoji } from "@/components/ui/Emoji";
import { JoinByCode } from "@/components/app/JoinByCode";

export const metadata = { title: "Пригласить партнёра" };

export default async function InvitePage() {
  const { couple } = await requireUser();
  if (couple.partner) redirect("/app");
  return (
    <div className="flex flex-col items-center pt-6 text-center">
      <Emoji name="letter" size={88} priority />
      <h1 className="mt-3 text-[28px] font-extrabold">Пригласите партнёра</h1>
      <p className="mt-2 max-w-sm text-muted">Отправьте ссылку — как только партнёр войдёт, вы окажетесь в одной паре, а эта страница обновится.</p>
      <div className="mt-6 w-full max-w-sm">
        <ShareInvite url={`${SITE_URL}/join/${couple.inviteCode}`} code={couple.inviteCode} />
      </div>
      <div className="mt-10 w-full max-w-sm rounded-[24px] bg-lavender p-5 text-left">
        <p className="font-extrabold">Вас уже пригласили?</p>
        <p className="mt-1 text-sm text-muted">Введите код из сообщения партнёра.</p>
        <JoinByCode />
      </div>
    </div>
  );
}
