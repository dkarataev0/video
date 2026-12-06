import Link from "next/link";
import { requireUser } from "@/lib/server/users";
import { getPremiumUntil } from "@/lib/server/games";
import { ProfileForm } from "@/components/app/ProfileForm";
import { UnlinkButton } from "@/components/app/UnlinkButton";
import { Avatar } from "@/components/ui/Avatar";
import { Emoji } from "@/components/ui/Emoji";
import { ButtonLink } from "@/components/ui/Button";

export const metadata = { title: "Профиль" };
const SUPPORT = process.env.NEXT_PUBLIC_SUPPORT_TELEGRAM || "vdvoem_support";

export default async function ProfilePage() {
  const { user, couple } = await requireUser();
  const until = await getPremiumUntil([user.id, couple.partner?.id]);
  const logins = [user.vkId && "VK ID", user.yandexId && "Яндекс ID", user.telegramId && "Telegram"].filter(Boolean);

  return (
    <div className="flex flex-col gap-5 pt-2">
      <h1 className="text-[28px] font-extrabold">Профиль</h1>

      <ProfileForm name={user.name} avatar={user.avatar} />

      <section aria-labelledby="pair-title" className="rounded-[26px] bg-pink p-5">
        <h2 id="pair-title" className="text-[18px] font-extrabold">Партнёр</h2>
        {couple.partner ? (
          <div className="mt-3 flex items-center gap-3">
            <Avatar avatar={couple.partner.avatar} name={couple.partner.name} size={52} />
            <div className="flex-1">
              <p className="font-extrabold">{couple.partner.name || "Партнёр"}</p>
              {couple.pairedAt && <p className="text-sm text-muted">вместе с {couple.pairedAt.toLocaleDateString("ru-RU")}</p>}
            </div>
            <UnlinkButton />
          </div>
        ) : (
          <div className="mt-2">
            <p className="text-sm text-muted">Пока вы играете одни.</p>
            <ButtonLink href="/app/invite" size="sm" className="mt-3">Пригласить</ButtonLink>
          </div>
        )}
      </section>

      <section aria-labelledby="prem-title" className="flex items-center gap-4 rounded-[26px] bg-lemon p-5">
        <Emoji name="crown" size={48} />
        <div className="flex-1">
          <h2 id="prem-title" className="text-[18px] font-extrabold">Premium</h2>
          <p className="text-sm text-muted">
            {until ? `Активен до ${until.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}` : "Не активен"}
          </p>
        </div>
        <ButtonLink href="/app/premium" size="sm" variant={until ? "white" : "primary"}>{until ? "Продлить" : "Открыть"}</ButtonLink>
      </section>

      <section className="rounded-[26px] bg-white p-5 ring-1 ring-line">
        <p className="text-sm text-muted">Вход: {logins.length ? logins.join(", ") : "тестовый аккаунт"}</p>
        <nav aria-label="Документы" className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-bold">
          <a href={`https://t.me/${SUPPORT}`} target="_blank" rel="noopener noreferrer" className="text-accent">Поддержка</a>
          <Link href="/legal/offer" className="text-ink">Оферта</Link>
          <Link href="/legal/privacy" className="text-ink">Политика</Link>
        </nav>
        <form action="/api/auth/logout" method="post" className="mt-5">
          <button className="h-12 w-full rounded-full bg-[#F3F0F6] font-extrabold text-ink transition hover:bg-[#ECE7F1]">Выйти</button>
        </form>
      </section>
    </div>
  );
}
