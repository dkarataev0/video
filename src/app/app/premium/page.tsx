import Link from "next/link";
import { db } from "@/lib/server/db";
import { requireUser } from "@/lib/server/users";
import { getPremiumUntil } from "@/lib/server/games";
import { syncPendingFor, yookassaEnabled } from "@/lib/server/payments";
import { PLANS, PREMIUM_GAMES_COUNT } from "@/lib/catalog";
import { Emoji } from "@/components/ui/Emoji";
import { BuyPlans } from "@/components/app/BuyPlans";

export const metadata = { title: "Premium" };

const PERKS: [string, string][] = [
  ["sparkles", `Все ${PREMIUM_GAMES_COUNT} игр во всех 10 форматах`],
  ["hearts", "Одна оплата — Premium у вас обоих"],
  ["fire", "Темы 18+, деньги, семья, ценности и другие"],
  ["shield", "Без автопродления: карта не сохраняется"],
];

export default async function PremiumPage({ searchParams }: { searchParams: Promise<{ paid?: string; game?: string }> }) {
  const sp = await searchParams;
  const { user, couple } = await requireUser();
  if (sp.paid) await syncPendingFor(user.id);
  const until = await getPremiumUntil([user.id, couple.partner?.id]);
  const game = sp.game ? await db.game.findUnique({ where: { slug: sp.game }, select: { title: true, slug: true } }) : null;

  return (
    <div className="flex flex-col gap-5 pt-2">
      <section className="flex flex-col items-center rounded-[28px] bg-gradient-to-br from-[#FFE3EF] via-[#FFF4CF] to-[#EEE8FF] p-6 text-center">
        <Emoji name="crown" size={96} priority />
        <h1 className="mt-2 text-[30px] font-extrabold leading-tight">Premium для двоих</h1>
        <p className="mt-2 max-w-sm text-muted">
          {game ? <>Игра «{game.title}» и ещё {PREMIUM_GAMES_COUNT} игр откроются сразу после оплаты.</> : "Откройте все игры и темы — и разговоров хватит надолго."}
        </p>
        {until && (
          <p className="mt-4 rounded-full bg-white/80 px-4 py-2 text-sm font-extrabold text-accent">
            {sp.paid ? "Оплата прошла! " : ""}Активен до {until.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}
          </p>
        )}
        {sp.paid && !until && (
          <p className="mt-4 rounded-2xl bg-white/80 px-4 py-2 text-sm font-bold">Ждём подтверждение от банка — обновите страницу через минуту.</p>
        )}
      </section>

      <ul className="flex flex-col gap-2.5">
        {PERKS.map(([e, t]) => (
          <li key={t} className="flex items-center gap-3 rounded-[22px] bg-white px-4 py-3 ring-1 ring-line">
            <Emoji name={e} size={32} />
            <span className="font-bold">{t}</span>
          </li>
        ))}
      </ul>

      <BuyPlans plans={Object.values(PLANS)} renew={!!until} test={!yookassaEnabled()} />

      <p className="text-center text-xs leading-relaxed text-muted">
        Разовый платёж через ЮKassa. Автоматических списаний нет — когда срок закончится, продлите вручную.
        {until && " Новая оплата добавит месяцы к текущему сроку."} Оплачивая, вы принимаете{" "}
        <Link href="/legal/offer" className="underline">оферту</Link>.
      </p>
      {game && <Link href="/app" className="text-center text-sm font-bold text-muted">← Вернуться к играм</Link>}
    </div>
  );
}
