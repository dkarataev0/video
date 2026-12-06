"use client";
import { useState } from "react";
import { Splash, ErrorScreen } from "@/components/tma/Screens";
import { useApi } from "@/lib/tg/hooks";
import { api } from "@/lib/tg/api";
import { alertDialog, confirmDialog, haptic } from "@/lib/tg/webapp";

type Stats = {
  couples: number; paired: number; payingCouples: number;
  conversion: number | null; renewalRate: number | null;
  revenueStars: number; arpuStars: number | null; arppuStars: number | null;
  activeSubscriptions: number; canceledSubscriptions: number;
  churn: { month: string; activeAtStart: number; started: number; churned: number; rate: number | null }[];
  funnel: { name: string; count: number }[];
  config: { premiumPriceStars: number; premiumPriceVariants: number[] | null; winbackPriceStars: number; giftPriceStars: number; packPriceStars: number; trialDays: number };
  payments: { id: string; kind: string; amount: number; at: string; refunded: boolean; user: string; chargeId: string }[];
};

const pct = (v: number | null) => (v === null ? "—" : `${Math.round(v * 1000) / 10}%`);
const num = (v: number | null) => (v === null ? "—" : (Math.round(v * 10) / 10).toLocaleString("ru-RU"));

const CONFIG_FIELDS: { key: string; label: string; get: (c: Stats["config"]) => string }[] = [
  { key: "premium_price_stars", label: "Цена подписки, ⭐", get: (c) => String(c.premiumPriceStars) },
  { key: "premium_price_variants", label: "A/B-варианты цены (через запятую, пусто — выкл.)", get: (c) => c.premiumPriceVariants?.join(", ") ?? "" },
  { key: "winback_price_stars", label: "Цена winback, ⭐", get: (c) => String(c.winbackPriceStars) },
  { key: "gift_price_stars", label: "Цена подарка, ⭐", get: (c) => String(c.giftPriceStars) },
  { key: "pack_price_stars", label: "Цена набора, ⭐", get: (c) => String(c.packPriceStars) },
  { key: "trial_days", label: "Дней пробного Premium", get: (c) => String(c.trialDays) },
];

/** Дашборд для ADMIN_TELEGRAM_IDS: конверсия, продления, отток, доход на пару, цены, возвраты */
export default function AdminPage() {
  const { data, error, reload } = useApi<Stats>("/api/admin/stats");
  if (error) return <ErrorScreen title="Нет доступа" text={error.message} />;
  if (!data) return <Splash />;
  const maxFunnel = Math.max(1, ...data.funnel.map((f) => f.count));

  return (
    <div className="flex flex-col gap-5 pt-2 pb-6">
      <h1 className="text-[28px] font-extrabold">Статистика</h1>
      <div className="grid grid-cols-2 gap-2.5">
        <Tile label="Конверсия в оплату" value={pct(data.conversion)} hint={`${data.payingCouples} из ${data.paired} пар`} />
        <Tile label="Доля продлений" value={pct(data.renewalRate)} hint="подписки старше 30 дн." />
        <Tile label="Доход на пару" value={`${num(data.arpuStars)} ⭐`} hint={`на платящую: ${num(data.arppuStars)} ⭐`} />
        <Tile label="Выручка" value={`${data.revenueStars.toLocaleString("ru-RU")} ⭐`} hint="без возвратов" />
        <Tile label="Активных подписок" value={String(data.activeSubscriptions)} hint={`из них без автопродления: ${data.canceledSubscriptions}`} />
        <Tile label="Пар" value={String(data.couples)} hint={`в паре: ${data.paired}`} />
      </div>

      <section className="rounded-[24px] bg-card p-4 ring-1 ring-line">
        <h2 className="font-extrabold">Воронка за 30 дней</h2>
        <ul className="mt-3 flex flex-col gap-1.5">
          {data.funnel.map((f) => (
            <li key={f.name} className="grid grid-cols-[120px_1fr_44px] items-center gap-2 text-sm">
              <span className="truncate font-bold">{f.name}</span>
              <span className="h-3 overflow-hidden rounded-full bg-soft"><span className="block h-full rounded-full bg-accent" style={{ width: `${(f.count / maxFunnel) * 100}%` }} /></span>
              <span className="text-right tabular-nums">{f.count}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="overflow-x-auto rounded-[24px] bg-card p-4 ring-1 ring-line">
        <h2 className="font-extrabold">Отток по месяцам</h2>
        <table className="mt-3 w-full text-sm tabular-nums">
          <thead className="text-left text-muted"><tr><th className="py-1 font-bold">Месяц</th><th className="font-bold">На начало</th><th className="font-bold">Новых</th><th className="font-bold">Ушло</th><th className="font-bold">Отток</th></tr></thead>
          <tbody>
            {data.churn.map((c) => (
              <tr key={c.month} className="border-t border-line"><td className="py-1.5">{c.month}</td><td>{c.activeAtStart}</td><td>{c.started}</td><td>{c.churned}</td><td>{pct(c.rate)}</td></tr>
            ))}
          </tbody>
        </table>
      </section>

      <ConfigEditor config={data.config} onSaved={reload} />

      <section className="rounded-[24px] bg-card p-4 ring-1 ring-line">
        <h2 className="font-extrabold">Платежи</h2>
        <ul className="mt-2 flex flex-col">
          {data.payments.map((p) => (
            <li key={p.id} className="flex items-center gap-2 border-t border-line py-2 text-sm first:border-0">
              <div className="min-w-0 flex-1">
                <p className="truncate font-bold">{p.user} · {p.kind} · {p.amount} ⭐</p>
                <p className="truncate text-xs text-muted">{new Date(p.at).toLocaleString("ru-RU")} · {p.chargeId}</p>
              </div>
              {p.refunded ? <span className="text-xs font-bold text-muted">возврат</span> : <RefundButton id={p.id} label={`${p.amount} ⭐ (${p.user})`} onDone={reload} />}
            </li>
          ))}
          {!data.payments.length && <li className="text-sm text-muted">Платежей пока нет</li>}
        </ul>
      </section>
    </div>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-[22px] bg-card p-4 ring-1 ring-line">
      <p className="text-xs font-bold text-muted">{label}</p>
      <p className="mt-1 text-[24px] font-extrabold leading-tight tabular-nums">{value}</p>
      <p className="mt-0.5 text-xs text-muted">{hint}</p>
    </div>
  );
}

function RefundButton({ id, label, onDone }: { id: string; label: string; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className="h-11 shrink-0 rounded-full bg-soft px-3 text-xs font-extrabold disabled:opacity-50"
      onClick={async () => {
        if (!(await confirmDialog(`Вернуть ${label}? Доступ будет отключён.`))) return;
        setBusy(true);
        try {
          await api("/api/admin/refund", { method: "POST", json: { paymentId: id } });
          haptic.success();
          onDone();
        } catch (e) {
          await alertDialog((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      Вернуть
    </button>
  );
}

function ConfigEditor({ config, onSaved }: { config: Stats["config"]; onSaved: () => void }) {
  const [vals, setVals] = useState(() => Object.fromEntries(CONFIG_FIELDS.map((f) => [f.key, f.get(config)])));
  const [busy, setBusy] = useState<string | null>(null);
  const save = async (key: string) => {
    const raw = vals[key].trim();
    const value = key === "premium_price_variants"
      ? (raw ? raw.split(/[,\s]+/).filter(Boolean).map(Number) : null)
      : raw ? Number(raw) : null;
    setBusy(key);
    try {
      await api("/api/admin/config", { method: "POST", json: { key, value } });
      haptic.success();
      onSaved();
    } catch (e) {
      await alertDialog((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  return (
    <section className="rounded-[24px] bg-card p-4 ring-1 ring-line">
      <h2 className="font-extrabold">Цены и пробный период</h2>
      <p className="text-xs text-muted">Меняются без релиза, применяются в течение минуты.</p>
      <div className="mt-3 flex flex-col gap-2.5">
        {CONFIG_FIELDS.map((f) => (
          <label key={f.key} className="flex flex-col gap-1">
            <span className="text-xs font-bold text-muted">{f.label}</span>
            <span className="flex gap-2">
              <input value={vals[f.key]} inputMode="numeric" onChange={(e) => setVals((v) => ({ ...v, [f.key]: e.target.value }))} className="h-11 min-w-0 flex-1 rounded-full bg-soft px-4 font-bold outline-none" />
              <button type="button" disabled={busy === f.key} onClick={() => save(f.key)} className="h-11 rounded-full bg-accent px-4 text-sm font-extrabold text-white disabled:opacity-50">OK</button>
            </span>
          </label>
        ))}
      </div>
    </section>
  );
}
