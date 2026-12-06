"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProfileForm } from "@/components/app/ProfileForm";
import { Avatar } from "@/components/ui/Avatar";
import { Emoji } from "@/components/ui/Emoji";
import { ButtonLink } from "@/components/ui/Button";
import { useSession } from "@/components/tma/Session";
import { api } from "@/lib/tg/api";
import { alertDialog, haptic, openUrl, popup } from "@/lib/tg/webapp";
import { invalidate } from "@/lib/tg/hooks";
import { fmtDate, fmtDateFull } from "@/lib/format";

const SUPPORT = process.env.NEXT_PUBLIC_SUPPORT_TELEGRAM || "vdvoem_support";

export default function ProfilePage() {
  const { boot, reload } = useSession();
  const router = useRouter();
  const { user, couple, premium: p } = boot;

  const unlink = async () => {
    const id = await popup({
      title: "Выйти из пары?",
      message: `Общие ответы с ${couple.partner?.name ?? "партнёром"} больше не будут видны. Подписка останется у того, кто платил.`,
      buttons: [{ id: "unlink", type: "destructive", text: "Выйти из пары" }, { type: "cancel" }],
    });
    if (id !== "unlink") return;
    try {
      await api("/api/couple/unlink", { method: "POST" });
      haptic.success();
      invalidate("/api/");
      await reload();
      router.replace("/app");
    } catch (e) {
      await alertDialog((e as Error).message);
    }
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const premiumText =
    !p.active ? "Не активен" :
    p.source === "trial" ? `Пробный до ${fmtDate(p.until!)}` :
    p.source === "gift" ? `Подарок до ${fmtDate(p.until!)}` :
    p.subscription?.status === "canceled" ? `До ${fmtDate(p.until!)}, без автопродления` :
    `Следующее списание ${fmtDate(p.until!)}`;

  return (
    <div className="flex flex-col gap-5 pt-2">
      <h1 className="text-[28px] font-extrabold">Профиль</h1>

      <ProfileForm name={user.name} avatar={user.avatar} onSaved={reload} />

      <section aria-labelledby="pair-title" className="rounded-[26px] bg-pink p-5">
        <h2 id="pair-title" className="text-[18px] font-extrabold">Партнёр</h2>
        {couple.partner ? (
          <div className="mt-3 flex items-center gap-3">
            <Avatar avatar={couple.partner.avatar} name={couple.partner.name} size={52} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-extrabold">{couple.partner.name || "Партнёр"}</p>
              {couple.pairedAt && <p className="text-sm text-muted">вместе с {fmtDateFull(couple.pairedAt)}</p>}
            </div>
            <button type="button" onClick={unlink} className="h-11 rounded-full bg-card px-4 text-sm font-extrabold text-muted">Выйти</button>
          </div>
        ) : (
          <div className="mt-2">
            <p className="text-sm text-muted">Пока вы играете одни.</p>
            <ButtonLink href="/app/invite" size="sm" className="mt-3">Пригласить</ButtonLink>
          </div>
        )}
      </section>

      <Link href={p.subscription && p.subscription.status !== "expired" ? "/app/profile/subscription" : "/app/premium"} className="flex items-center gap-4 rounded-[26px] bg-lemon p-5">
        <Emoji name="crown" size={48} />
        <div className="flex-1">
          <h2 className="text-[18px] font-extrabold">{p.subscription && p.subscription.status !== "expired" ? "Подписка" : "Premium"}</h2>
          <p className="text-sm text-muted">{premiumText}</p>
        </div>
        <span className="text-xl font-extrabold text-muted" aria-hidden="true">›</span>
      </Link>

      <nav aria-label="Помощь и документы" className="flex flex-col overflow-hidden rounded-[26px] bg-card ring-1 ring-line">
        <Row onClick={() => openUrl(`https://t.me/${SUPPORT}`)} emoji="speech">Поддержка</Row>
        <Row onClick={() => router.push("/app/premium")} emoji="gift">Подарить Premium другой паре</Row>
        <Row onClick={() => openUrl(`${origin}/legal/offer`)} emoji="scale">Оферта и автопродление</Row>
        <Row onClick={() => openUrl(`${origin}/legal/privacy`)} emoji="shield">Политика конфиденциальности</Row>
      </nav>
    </div>
  );
}

function Row({ children, emoji, onClick }: { children: React.ReactNode; emoji: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-14 items-center gap-3 border-b border-line px-5 text-left font-bold last:border-0 active:bg-soft">
      <Emoji name={emoji} size={26} />
      <span className="flex-1">{children}</span>
      <span className="text-muted" aria-hidden="true">›</span>
    </button>
  );
}
