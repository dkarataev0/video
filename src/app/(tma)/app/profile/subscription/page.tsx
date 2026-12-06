"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Emoji } from "@/components/ui/Emoji";
import { Splash, ErrorScreen } from "@/components/tma/Screens";
import { useMainButton } from "@/components/tma/BottomButtons";
import { useSession, type PremiumView } from "@/components/tma/Session";
import { useApi } from "@/lib/tg/hooks";
import { api } from "@/lib/tg/api";
import { alertDialog, confirmDialog, haptic } from "@/lib/tg/webapp";
import { fmtDateFull } from "@/lib/format";

/** Профиль → Подписка: статус, дата следующего списания, цена, отключение/включение автопродления */
export default function SubscriptionPage() {
  const router = useRouter();
  const { reload: reloadSession } = useSession();
  const { data, error, reload } = useApi<{ premium: PremiumView }>("/api/premium");
  const [busy, setBusy] = useState(false);
  const s = data?.premium.subscription;

  const act = async (action: "cancel" | "reactivate") => {
    if (action === "cancel" && !(await confirmDialog(`Отключить автопродление? Premium продолжит работать до ${fmtDateFull(s!.paidUntil)}, потом списаний не будет.`))) return;
    setBusy(true);
    try {
      await api("/api/subscription", { method: "POST", json: { action } });
      haptic.success();
      await Promise.all([reload(), reloadSession()]);
    } catch (e) {
      await alertDialog((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const live = s && s.status !== "expired";
  useMainButton(
    !data ? null
    : !live ? { text: "Оформить Premium", onClick: () => router.replace("/app/premium") }
    : !s.isPayer ? null
    : s.status === "active" ? null
    : { text: "Включить снова", loading: busy, onClick: () => act("reactivate") },
  );

  if (error) return <ErrorScreen title="Не удалось загрузить" text={error.message} onRetry={reload} />;
  if (!data) return <Splash />;

  if (!live) {
    return (
      <div className="flex flex-col items-center gap-3 pt-10 text-center">
        <Emoji name="crown" size={88} />
        <h1 className="text-[26px] font-extrabold">Подписки нет</h1>
        <p className="max-w-sm text-muted">{s?.status === "expired" ? `Подписка закончилась ${fmtDateFull(s.paidUntil)}. Сыгранные игры и результаты остались с вами.` : "Оформите Premium — и все игры откроются для вас двоих."}</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 pt-2">
      <h1 className="text-[28px] font-extrabold">Подписка</h1>
      <section className="flex flex-col gap-3 rounded-[26px] bg-card p-5 ring-1 ring-line">
        <div className="flex items-center gap-3">
          <Emoji name="crown" size={48} />
          <div>
            <p className="text-[18px] font-extrabold">Premium для пары</p>
            <p className={`text-sm font-bold ${s.status === "active" ? "text-[#2E9A6A]" : "text-muted"}`}>
              {s.status === "active" ? "Активна, автопродление включено" : "Автопродление выключено"}
            </p>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-[18px] bg-soft p-3">
            <dt className="text-muted">{s.status === "active" ? "Следующее списание" : "Premium работает до"}</dt>
            <dd className="mt-0.5 font-extrabold">{fmtDateFull(s.paidUntil)}</dd>
          </div>
          <div className="rounded-[18px] bg-soft p-3">
            <dt className="text-muted">Цена</dt>
            <dd className="mt-0.5 font-extrabold">{s.priceStars} ⭐ / 30 дней</dd>
          </div>
        </dl>
        <p className="text-sm text-muted">{s.isPayer ? "Оплачиваете вы — Premium у вас обоих." : `Оплачивает ${s.payerName}. Управлять автопродлением может только он(а).`}</p>
      </section>

      {s.isPayer && s.status === "active" && (
        <button type="button" disabled={busy} onClick={() => act("cancel")} className="h-12 rounded-full bg-soft font-extrabold text-muted disabled:opacity-50">
          {busy ? "Отключаем…" : "Отключить автопродление"}
        </button>
      )}
      {s.status === "canceled" && (
        <p className="text-center text-sm text-muted">Доступ сохранится до {fmtDateFull(s.paidUntil)}. После этого игры и результаты, которые вы уже открыли, останутся видны.</p>
      )}
      <p className="text-center text-xs text-muted">Списание — в Telegram Stars раз в 30 дней. За 3 дня до списания бот пришлёт напоминание.</p>
    </div>
  );
}
