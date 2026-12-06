"use client";
import { useState } from "react";
import { Button } from "../ui/Button";
import { ymGoal } from "../Metrika";

type Plan = { id: string; months: number; price: number; title: string; note: string };

export function BuyPlans({ plans, renew, test }: { plans: readonly Plan[]; renew: boolean; test: boolean }) {
  const [sel, setSel] = useState(plans[plans.length - 1].id);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const plan = plans.find((p) => p.id === sel)!;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Тариф">
        {plans.map((p) => {
          const on = p.id === sel;
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setSel(p.id)}
              className={`relative flex flex-col items-start rounded-[24px] border-2 p-4 text-left transition ${on ? "border-accent bg-pink" : "border-line bg-white"}`}
            >
              {p.months === 3 && <span className="absolute -top-2.5 right-3 rounded-full bg-accent-gradient px-2.5 py-0.5 text-[11px] font-extrabold text-white">выгодно</span>}
              <span className="text-[15px] font-extrabold">{p.title}</span>
              <span className="mt-1 text-[26px] font-extrabold">{p.price} ₽</span>
              <span className="text-[12px] font-bold text-muted">{Math.round(p.price / p.months)} ₽/мес · {p.note}</span>
            </button>
          );
        })}
      </div>
      <Button
        size="lg"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          ymGoal("payment_started", { plan: sel });
          const r = await fetch("/api/payments/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan: sel }) });
          const j = await r.json();
          if (!r.ok) { setErr(j.error); setBusy(false); return; }
          window.location.href = j.confirmationUrl;
        }}
      >
        {busy ? "Переходим к оплате…" : `${renew ? "Продлить" : "Оплатить"} ${plan.price} ₽`}
      </Button>
      {test && <p className="text-center text-xs font-bold text-muted">Тестовый режим: ЮKassa не настроена, оплата активируется сразу.</p>}
      {err && <p role="alert" className="text-center text-sm font-bold text-accent">{err}</p>}
    </div>
  );
}
