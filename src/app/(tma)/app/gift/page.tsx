"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Splash, ErrorScreen, ScreenTitle } from "@/components/tma/Screens";
import { useMainButton } from "@/components/tma/BottomButtons";
import { useSession } from "@/components/tma/Session";
import { useApi } from "@/lib/tg/hooks";
import { api } from "@/lib/tg/api";
import { alertDialog, haptic } from "@/lib/tg/webapp";
import { fmtDate } from "@/lib/format";

type GiftInfo = { from: { name: string; avatar: string | null } | null; redeemed: boolean; mine: boolean };

export default function GiftPage() {
  return <Suspense fallback={<Splash />}><Gift /></Suspense>;
}

function Gift() {
  const code = useSearchParams().get("code") || "";
  const router = useRouter();
  const { reload } = useSession();
  const { data, error } = useApi<GiftInfo>(code ? `/api/gift/${encodeURIComponent(code)}` : null);
  const [busy, setBusy] = useState(false);
  const [until, setUntil] = useState<string | null>(null);

  const redeem = async () => {
    setBusy(true);
    try {
      const r = await api<{ until: string }>("/api/gift/redeem", { method: "POST", json: { code } });
      haptic.success();
      setUntil(r.until);
      await reload();
    } catch (e) {
      await alertDialog((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const done = until || data?.mine;
  useMainButton(!data ? null : done || data.redeemed ? { text: "К играм", onClick: () => router.replace("/app") } : { text: "Активировать подарок", shine: true, loading: busy, onClick: redeem });

  if (!code || error) return <ErrorScreen title="Подарок не найден" text={error?.message ?? "Проверьте ссылку"} />;
  if (!data) return <Splash />;
  return (
    <div className="flex flex-col items-center gap-5 pt-8 text-center">
      <ScreenTitle
        emoji="gift"
        title={done ? "Premium активирован!" : data.redeemed ? "Подарок уже активирован" : "Вам подарили Premium"}
        sub={
          done ? (until ? `Все игры открыты для вас двоих до ${fmtDate(until)}.` : "Подарок уже работает у вашей пары.")
          : data.redeemed ? "Этой ссылкой уже воспользовалась другая пара."
          : "30 дней всех игр и тем — для вас обоих. Без автопродления и без оплаты."
        }
      />
      {data.from && (
        <div className="flex items-center gap-3 rounded-full bg-card px-4 py-2 shadow-[var(--shadow-soft)]">
          <Avatar avatar={data.from.avatar} name={data.from.name} size={36} />
          <span className="text-sm font-bold">от {data.from.name}</span>
        </div>
      )}
    </div>
  );
}
