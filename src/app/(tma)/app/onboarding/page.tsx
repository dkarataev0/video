"use client";
import { AnimatePresence, m } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ProgressHeart } from "@/components/ProgressHeart";
import { FormatCarousel } from "@/components/FormatCarousel";
import { ShareInvite, shareInviteLink } from "@/components/ShareInvite";
import { Avatar } from "@/components/ui/Avatar";
import { Emoji } from "@/components/ui/Emoji";
import { Button } from "@/components/ui/Button";
import { ScreenTitle } from "@/components/tma/Screens";
import { useMainButton, useSecondaryButton } from "@/components/tma/BottomButtons";
import { useBackHandler } from "@/components/tma/TelegramProvider";
import { useSession } from "@/components/tma/Session";
import { ymGoal } from "@/components/Metrika";
import { AVATAR_EMOJIS, CATEGORIES, PASTELS } from "@/lib/catalog";
import { squareAvatar, dataUrlToBlob } from "@/lib/image";
import { api, uploadMedia } from "@/lib/tg/api";
import { cloud, haptic, requestWriteAccess, tg } from "@/lib/tg/webapp";
import { invalidate } from "@/lib/tg/hooks";

type Step = "name" | "photo" | "games" | "topics" | "invite";
const STEPS: Step[] = ["name", "photo", "games", "topics", "invite"];
const KEY = "onboarding";
type Draft = { step: Step; name: string; avatar: string | null; topics: string[] };

export default function OnboardingPage() {
  const { boot, reload } = useSession();
  const router = useRouter();
  const [d, setD] = useState<Draft>({ step: "name", name: boot.user.name, avatar: boot.user.avatar, topics: boot.user.topics });
  const [dir, setDir] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const restored = useRef(false);

  // Прогресс онбординга — в CloudStorage: не теряется при закрытии и синхронизируется между устройствами
  useEffect(() => {
    cloud.get(KEY).then((v) => {
      restored.current = true;
      if (!v) return;
      try {
        const saved = JSON.parse(v) as Draft;
        if (STEPS.includes(saved.step)) setD((cur) => ({ ...cur, ...saved, avatar: saved.avatar?.startsWith("data:") ? cur.avatar : saved.avatar ?? cur.avatar }));
      } catch {}
    });
  }, []);
  useEffect(() => {
    if (restored.current) cloud.set(KEY, JSON.stringify({ ...d, avatar: d.avatar?.startsWith("data:") ? null : d.avatar }));
  }, [d]);

  const idx = STEPS.indexOf(d.step);
  const go = (to: Step) => {
    setDir(STEPS.indexOf(to) > idx ? 1 : -1);
    setError(null);
    setD((x) => ({ ...x, step: to }));
  };

  const save = (body: Record<string, unknown>) => api("/api/me", { method: "POST", json: body });

  const finish = async () => {
    await save({ onboarded: true });
    await cloud.remove(KEY);
    ymGoal("onboarding_done");
    // Разрешение писать в личку — до первого уведомления от бота
    if (!boot.user.allowsWriteToPm && (await requestWriteAccess())) await save({ allowsWriteToPm: true });
    invalidate("/api/");
    await reload();
    router.replace("/app");
  };

  const next = async () => {
    setBusy(true);
    setError(null);
    try {
      if (d.step === "name") await save({ name: d.name.trim() });
      if (d.step === "photo" && d.avatar && d.avatar !== boot.user.avatar) {
        let avatar = d.avatar;
        if (avatar.startsWith("data:")) avatar = `media:${await uploadMedia(await dataUrlToBlob(avatar), "avatar")}`;
        await save({ avatar });
        setD((x) => ({ ...x, avatar }));
      }
      if (d.step === "topics") await save({ topics: d.topics });
      if (d.step === "invite") return await finish();
      haptic.light();
      go(STEPS[idx + 1]);
    } catch (e) {
      setError((e as Error).message);
      haptic.error();
    } finally {
      setBusy(false);
    }
  };

  useBackHandler(() => (idx === 0 ? tg()?.close() : go(STEPS[idx - 1])));

  const canContinue = d.step === "name" ? d.name.trim().length > 0 : d.step === "topics" ? d.topics.length > 0 : true;
  const partner = boot.couple.partner;
  const inviteStep = d.step === "invite";

  useMainButton({
    text: inviteStep ? (partner ? "Начать играть" : "Пригласить") : "Продолжить",
    onClick: inviteStep && !partner ? () => shareInviteLink(boot.couple.inviteLink) : next,
    disabled: !canContinue,
    loading: busy,
    shine: inviteStep && !partner,
  });
  useSecondaryButton(inviteStep && !partner ? { text: "Приглашу позже", onClick: next, loading: busy } : null);

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-3 pb-2">
        <div className="flex-1"><ProgressHeart value={(idx + 1) / STEPS.length} label={`Шаг ${idx + 1} из ${STEPS.length}`} /></div>
        <span className="text-[13px] font-bold text-muted">{idx + 1}/{STEPS.length}</span>
      </div>
      <div className="relative overflow-x-clip pt-6">
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <m.section
            key={d.step}
            initial={{ x: dir * 60, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: dir * -60, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            {d.step === "name" && (
              <div className="flex flex-col items-center">
                <ScreenTitle emoji="wave" title="Как вас зовут?" />
                <label htmlFor="onb-name" className="sr-only">Ваше имя</label>
                <input
                  id="onb-name"
                  maxLength={40}
                  value={d.name}
                  onChange={(e) => setD((x) => ({ ...x, name: e.target.value }))}
                  onKeyDown={(e) => e.key === "Enter" && canContinue && next()}
                  placeholder="Ваше имя"
                  enterKeyHint="next"
                  className="mt-10 w-full max-w-sm border-0 border-b-[3px] border-accent bg-transparent pb-2 text-center text-[28px] font-extrabold text-ink outline-none placeholder:text-muted/40 focus-visible:outline-none"
                />
                <p className="mt-3 text-sm text-muted">Так вас увидит партнёр</p>
              </div>
            )}
            {d.step === "photo" && <PhotoStep name={d.name} avatar={d.avatar} tgPhoto={boot.user.avatar} onChange={(avatar) => setD((x) => ({ ...x, avatar }))} />}
            {d.step === "games" && (
              <div>
                <ScreenTitle title="Мини-игры для двоих" sub="Выбираете формат. Отвечаете по очереди и сравниваете, где совпали." />
                <div className="mt-6"><FormatCarousel compact /></div>
              </div>
            )}
            {d.step === "topics" && (
              <div>
                <ScreenTitle title="Темы для вас двоих" sub="Выберите всё, что интересно — покажем эти игры первыми." />
                <ul className="mt-6 flex flex-col gap-2.5">
                  {CATEGORIES.map((c) => {
                    const on = d.topics.includes(c.slug);
                    const pal = PASTELS[c.color];
                    return (
                      <li key={c.slug}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={on}
                          onClick={() => {
                            haptic.light();
                            setD((x) => ({ ...x, topics: on ? x.topics.filter((t) => t !== c.slug) : [...x.topics, c.slug] }));
                          }}
                          className="flex min-h-14 w-full items-center gap-3 rounded-[22px] px-4 py-2.5 text-left transition-transform active:scale-[0.98]"
                          style={{ background: pal.bg, boxShadow: on ? `inset 0 0 0 2.5px ${pal.ink}` : undefined }}
                        >
                          <Emoji name={c.emoji} size={36} />
                          <span className="flex-1 text-[16px] font-extrabold">{c.title}</span>
                          <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-transparent text-white" : "border-card bg-card/70"}`} style={on ? { background: pal.ink } : undefined} aria-hidden="true">
                            {on && <svg viewBox="0 0 16 16" width="12" height="12"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
            {inviteStep &&
              (partner ? (
                <div className="flex flex-col items-center text-center">
                  <ScreenTitle emoji="party" title={`Вы в паре с ${partner.name}!`} sub="Стартовые игры и «Игра дня» уже ждут — начните прямо сейчас." />
                  <div className="mt-8"><Avatar avatar={partner.avatar} name={partner.name} size={120} ring="var(--p-pink)" /></div>
                </div>
              ) : (
                <div className="flex flex-col items-center">
                  <ScreenTitle emoji="letter" title="Пригласите партнёра" sub="Отправьте ссылку в Telegram — как только партнёр откроет её, вы окажетесь в одной паре и получите 3 дня Premium." />
                  <div className="mt-8 w-full max-w-sm"><ShareInvite link={boot.couple.inviteLink} code={boot.couple.inviteCode} /></div>
                </div>
              ))}
            {error && <p role="alert" className="mt-5 rounded-2xl bg-badge px-4 py-3 text-center text-sm font-bold text-accent">{error}</p>}
          </m.section>
        </AnimatePresence>
      </div>
    </div>
  );
}

function PhotoStep({ name, avatar, tgPhoto, onChange }: { name: string; avatar: string | null; tgPhoto: string | null; onChange: (a: string | null) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-center">
      <ScreenTitle title="Добавьте фото" sub="Так приятнее играть вдвоём" />
      <m.div key={avatar ?? "none"} initial={{ scale: 0.85, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 18 }} className="mt-8">
        <Avatar avatar={avatar ?? "emoji:smile"} name={name} size={152} ring="var(--p-pink)" />
      </m.div>
      <div className="mt-8 flex w-full max-w-sm flex-col gap-2.5">
        <Button variant="soft" onClick={() => fileRef.current?.click()}>📷 {tgPhoto || avatar ? "Загрузить другое" : "Загрузить фото"}</Button>
        <Button
          variant="soft"
          onClick={() => {
            haptic.select();
            const cur = avatar?.startsWith("emoji:") ? AVATAR_EMOJIS.indexOf(avatar.slice(6)) : -1;
            onChange(`emoji:${AVATAR_EMOJIS[(cur + 1) % AVATAR_EMOJIS.length]}`);
          }}
        >
          🔄 Аватар-эмодзи
        </Button>
        {tgPhoto && avatar !== tgPhoto && <Button variant="ghost" onClick={() => onChange(tgPhoto)}>Вернуть фото из Telegram</Button>}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              setErr(null);
              onChange(await squareAvatar(f));
            } catch {
              setErr("Не получилось открыть фото");
            }
          }}
        />
        {err && <p role="alert" className="text-center text-sm font-bold text-accent">{err}</p>}
      </div>
    </div>
  );
}
