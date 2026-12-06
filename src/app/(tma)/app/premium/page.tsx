"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Emoji } from "@/components/ui/Emoji";
import { Splash, ErrorScreen } from "@/components/tma/Screens";
import { useMainButton, useSecondaryButton } from "@/components/tma/BottomButtons";
import { useSession, type PremiumView } from "@/components/tma/Session";
import { useApi } from "@/lib/tg/hooks";
import { api } from "@/lib/tg/api";
import { alertDialog, openUrl } from "@/lib/tg/webapp";
import { APP_NAME, PREMIUM_GAMES_COUNT } from "@/lib/catalog";
import { fmtDate, plural } from "@/lib/format";
import { askPartner, buy } from "./actions";

type PremiumData = {
  premium: PremiumView;
  priceStars: number;
  priceVariant: string;
  winback: { priceStars: number } | null;
  giftPriceStars: number;
  packPriceStars: number;
  packs: { slug: string; title: string; emoji: string; games: number; owned: boolean }[];
  partner: { id: string; name: string; avatar: string | null } | null;
  gamesCount: number;
};

const PERKS: [string, string][] = [
  ["sparkles", `Все ${PREMIUM_GAMES_COUNT} игр во всех 10 форматах`],
  ["hearts", "Платит один — Premium у вас обоих"],
  ["fire", "Темы 18+, путешествия, Новый год, деньги, семья"],
  ["calendar", "Новые игры каждую неделю"],
  ["shield", "Без рекламы. Отключить автопродление — в один тап"],
];

export default function PremiumPage() {
  return <Suspense fallback={<Splash />}><Premium /></Suspense>;
}

function Premium() {
  const sp = useSearchParams();
  const router = useRouter();
  const { reload: reloadSession } = useSession();
  const { data, error, reload } = useApi<PremiumData>("/api/premium");
  const [busy, setBusy] = useState<string | null>(null);
  const [justPaid, setJustPaid] = useState(false);
  const [giftLink, setGiftLink] = useState<string | null>(null);

  const p = data?.premium;
  const subActive = p?.source === "subscription" || (p?.subscription && p.subscription.status !== "expired");
  const winback = sp.get("offer") === "winback" && data?.winback ? data.winback : null;
  const price = winback?.priceStars ?? data?.priceStars ?? 0;
  const gameSlug = sp.get("game");

  const after = async (status: string) => {
    if (status === "paid") {
      setJustPaid(true);
      await Promise.all([reload(), reloadSession()]);
    }
  };

  const subscribe = async () => {
    setBusy("sub");
    try {
      const r = await buy(winback ? "winback" : "subscription");
      await after(r.status);
      if (r.status === "paid" && gameSlug) router.replace(`/app/game/${gameSlug}`);
    } finally {
      setBusy(null);
    }
  };

  const buyPack = async (slug: string) => {
    setBusy(slug);
    try { await after((await buy("pack", slug)).status); } finally { setBusy(null); }
  };

  const gift = async () => {
    setBusy("gift");
    try {
      const r = await buy("gift");
      if (r.status !== "paid" || !r.giftId) return;
      // Ждём successful_payment от бота — ссылка появится после подтверждения
      for (let k = 0; k < 15; k++) {
        const s = await api<{ paid: boolean; link: string | null }>(`/api/gift/status?id=${r.giftId}`);
        if (s.link) { setGiftLink(s.link); return; }
        await new Promise((res) => setTimeout(res, 1000));
      }
      await alertDialog("Оплата прошла, ссылку на подарок пришлёт бот в чат.");
    } finally {
      setBusy(null);
    }
  };

  useMainButton(
    data && !subActive && !justPaid
      ? { text: `${winback ? "Вернуть Premium" : "Оформить"} за ${price} ⭐`, shine: true, loading: busy === "sub", disabled: !!busy && busy !== "sub", onClick: subscribe }
      : data && (subActive || justPaid)
        ? { text: gameSlug ? "Играть" : "К играм", onClick: () => router.replace(gameSlug ? `/app/game/${gameSlug}` : "/app") }
        : null,
  );
  useSecondaryButton(data && !subActive && !justPaid && data.partner ? { text: "Попросить партнёра", onClick: () => askPartner(data.partner!.name) } : null);

  if (error) return <ErrorScreen title="Не удалось загрузить" text={error.message} onRetry={reload} />;
  if (!data || !p) return <Splash />;

  return (
    <div className="flex flex-col gap-5 pt-2">
      <section className="flex flex-col items-center rounded-[28px] bg-gradient-to-br from-pink via-lemon to-lavender p-6 text-center">
        <Emoji name="crown" size={96} priority />
        <h1 className="mt-2 text-[30px] font-extrabold leading-tight">Premium для пары</h1>
        <p className="mt-2 max-w-sm text-muted">
          {gameSlug ? "Эта игра и ещё " + PREMIUM_GAMES_COUNT + " откроются сразу после оплаты — у вас обоих." : "Все игры и темы для вас двоих. Разговоров хватит надолго."}
        </p>
        <Status p={p} justPaid={justPaid} />
      </section>

      {winback && (
        <section className="rounded-[24px] bg-badge p-4 text-center">
          <p className="text-[18px] font-extrabold text-accent">Мы скучали! Первый месяц — {winback.priceStars} ⭐ вместо {data.priceStars} ⭐</p>
          <p className="mt-1 text-sm text-muted">Дальше {data.priceStars} ⭐ каждые 30 дней, можно отключить в любой момент.</p>
        </section>
      )}

      <ul className="flex flex-col gap-2.5">
        {PERKS.map(([e, t]) => (
          <li key={t} className="flex items-center gap-3 rounded-[22px] bg-card px-4 py-3 ring-1 ring-line">
            <Emoji name={e} size={32} />
            <span className="font-bold">{t}</span>
          </li>
        ))}
      </ul>

      {!subActive && (
        <section className="rounded-[26px] bg-card p-5 text-center ring-2 ring-accent/50">
          <p className="text-[13px] font-extrabold tracking-wider text-accent">ПОДПИСКА ДЛЯ ДВОИХ</p>
          <p className="mt-1 text-[34px] font-extrabold leading-none">{price} ⭐ <span className="text-[16px] text-muted">/ 30 дней</span></p>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Автопродление каждые 30 дней. Отключить можно в любой момент в профиле. Оплата — Telegram Stars.
            {" "}<button type="button" className="underline" onClick={() => openUrl(`${location.origin}/legal/offer`)}>Оферта</button>
          </p>
        </section>
      )}

      {!subActive && (
        <section aria-labelledby="packs-title" className="flex flex-col gap-2.5">
          <h2 id="packs-title" className="text-[20px] font-extrabold">Или отдельные наборы — навсегда</h2>
          {data.packs.map((pk) => (
            <div key={pk.slug} className="flex items-center gap-3 rounded-[22px] bg-card px-4 py-3 ring-1 ring-line">
              <Emoji name={pk.emoji} size={36} />
              <div className="min-w-0 flex-1">
                <p className="font-extrabold">{pk.title}</p>
                <p className="text-sm text-muted">{pk.games} {plural(pk.games, "игра", "игры", "игр")} · входит в Premium</p>
              </div>
              {pk.owned ? (
                <span className="rounded-full bg-mint px-3 py-2 text-sm font-extrabold">Ваш ✓</span>
              ) : (
                <button type="button" disabled={!!busy} onClick={() => buyPack(pk.slug)} className="h-11 shrink-0 rounded-full bg-soft px-4 text-sm font-extrabold disabled:opacity-50">
                  {busy === pk.slug ? "…" : `${data.packPriceStars} ⭐`}
                </button>
              )}
            </div>
          ))}
        </section>
      )}

      <section aria-labelledby="gift-title" className="flex flex-col items-center gap-2 rounded-[26px] bg-lavender p-5 text-center">
        <Emoji name="gift" size={64} />
        <h2 id="gift-title" className="text-[20px] font-extrabold">Подарить Premium другой паре</h2>
        <p className="max-w-sm text-sm text-muted">30 дней всех игр, без автопродления. После оплаты получите ссылку-подарок — отправьте её друзьям.</p>
        {giftLink ? (
          <button
            type="button"
            className="mt-2 h-12 w-full rounded-full bg-accent font-extrabold text-white"
            onClick={() => openUrl(`https://t.me/share/url?url=${encodeURIComponent(giftLink)}&text=${encodeURIComponent(`Дарю вам месяц Premium в «${APP_NAME}» — играйте вдвоём 💝`)}`)}
          >
            Отправить подарок
          </button>
        ) : (
          <button type="button" disabled={!!busy} onClick={gift} className="mt-2 h-12 w-full rounded-full bg-card font-extrabold disabled:opacity-50">
            {busy === "gift" ? "Ждём оплату…" : `Подарить за ${data.giftPriceStars} ⭐`}
          </button>
        )}
      </section>

      {subActive && (
        <Link href="/app/profile/subscription" className="flex min-h-11 items-center justify-center text-sm font-bold text-muted">Управлять подпиской ›</Link>
      )}
    </div>
  );
}

function Status({ p, justPaid }: { p: PremiumView; justPaid: boolean }) {
  if (justPaid && !p.active) return <p className="mt-4 rounded-2xl bg-card/80 px-4 py-2 text-sm font-bold">Оплата прошла — подтверждаем… Экран обновится сам.</p>;
  if (!p.active || !p.until) return null;
  const label =
    p.source === "trial" ? `Пробный период до ${fmtDate(p.until)}` :
    p.source === "gift" ? `Подарок активен до ${fmtDate(p.until)}` :
    p.subscription?.status === "canceled" ? `Активен до ${fmtDate(p.until)}, автопродление выключено` :
    `Активен · следующее списание ${fmtDate(p.until)}`;
  return <p className="mt-4 rounded-full bg-card/80 px-4 py-2 text-sm font-extrabold text-accent">{justPaid ? "Готово! " : ""}{label}</p>;
}
