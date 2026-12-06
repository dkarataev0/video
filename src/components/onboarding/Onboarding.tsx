"use client";
import { AnimatePresence, m } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ProgressHeart } from "../ProgressHeart";
import { FormatCarousel } from "../FormatCarousel";
import { AuthButtons, type ProviderFlags } from "../AuthButtons";
import { ShareInvite } from "../ShareInvite";
import { Avatar } from "../ui/Avatar";
import { Emoji } from "../ui/Emoji";
import { Button } from "../ui/Button";
import { Logo } from "../ui/Logo";
import { ymGoal } from "../Metrika";
import { AVATAR_EMOJIS, PASTELS, type CategoryMeta } from "@/lib/catalog";
import { dataUrlToBlob, squareAvatar, uploadMedia } from "@/lib/image";

export type OnbStep = "name" | "photo" | "games" | "topics" | "login" | "invite";
const STEPS: OnbStep[] = ["name", "photo", "games", "topics", "login", "invite"];
const DRAFT_KEY = "vd_onboarding";

type Draft = { name: string; avatar: string | null; topics: string[] };
type Props = {
  initialStep: OnbStep;
  authError: string | null;
  providers: ProviderFlags;
  categories: (CategoryMeta & { count: number })[];
  user: { name: string; avatar: string | null; topics: string[] } | null;
  invite: { code: string; url: string } | null;
  partner: { name: string; avatar: string | null } | null;
};

const AUTH_ERRORS: Record<string, string> = {
  vk_not_configured: "Вход через VK ID ещё не настроен на сервере.",
  yandex_not_configured: "Вход через Яндекс ID ещё не настроен на сервере.",
  telegram_not_configured: "Вход через Telegram ещё не настроен на сервере.",
};

function plural(n: number, [one, few, many]: [string, string, string]) {
  const m10 = n % 10, m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
}

export function Onboarding({ initialStep, authError, providers, categories, user, invite, partner }: Props) {
  const router = useRouter();
  const loggedIn = !!user;
  const [step, setStep] = useState<OnbStep>(() => (!loggedIn && initialStep === "invite" ? "login" : loggedIn && initialStep === "login" ? "invite" : initialStep));
  const [dir, setDir] = useState(1);
  const [draft, setDraft] = useState<Draft>({ name: user?.name ?? "", avatar: user?.avatar ?? null, topics: user?.topics ?? [] });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(authError ? AUTH_ERRORS[authError] ?? "Не удалось войти. Попробуйте ещё раз." : null);
  const synced = useRef(false);

  // Восстанавливаем черновик из localStorage; после входа — сохраняем его в аккаунт
  useEffect(() => {
    let saved: Draft | null = null;
    try { saved = JSON.parse(localStorage.getItem(DRAFT_KEY) || "null"); } catch {}
    if (saved) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage доступен только после гидрации
      setDraft((d) => ({
        name: saved!.name || d.name,
        avatar: saved!.avatar || d.avatar,
        topics: saved!.topics?.length ? saved!.topics : d.topics,
      }));
    }
    if (loggedIn && saved && !synced.current) {
      synced.current = true;
      (async () => {
        try {
          let avatar = saved!.avatar;
          if (avatar?.startsWith("data:")) avatar = `media:${await uploadMedia(await dataUrlToBlob(avatar), "avatar")}`;
          await fetch("/api/me", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...(saved!.name && { name: saved!.name }),
              ...(avatar && { avatar }),
              ...(saved!.topics?.length && { topics: saved!.topics }),
            }),
          });
          localStorage.removeItem(DRAFT_KEY);
          if (avatar) setDraft((d) => ({ ...d, avatar }));
        } catch {}
      })();
    }
  }, [loggedIn]);

  const update = (patch: Partial<Draft>) => {
    setDraft((d) => {
      const next = { ...d, ...patch };
      if (!loggedIn) localStorage.setItem(DRAFT_KEY, JSON.stringify(next));
      return next;
    });
  };

  const idx = STEPS.indexOf(step);
  const go = (to: OnbStep) => {
    setDir(STEPS.indexOf(to) > idx ? 1 : -1);
    setStep(to);
    setError(null);
    const url = new URL(window.location.href);
    url.searchParams.set("step", to);
    url.searchParams.delete("auth_error");
    window.history.replaceState(null, "", url);
  };

  const canContinue = useMemo(() => {
    switch (step) {
      case "name": return draft.name.trim().length > 0;
      case "topics": return draft.topics.length > 0;
      case "login": return loggedIn;
      default: return true;
    }
  }, [step, draft, loggedIn]);

  const saveToAccount = async (patch: Record<string, unknown>) => {
    if (!loggedIn) return;
    const r = await fetch("/api/me", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
    if (!r.ok) throw new Error((await r.json()).error || "Не удалось сохранить");
  };

  const next = async () => {
    if (!canContinue || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (step === "name") await saveToAccount({ name: draft.name.trim() });
      if (step === "photo" && loggedIn && draft.avatar && draft.avatar !== user?.avatar) {
        let avatar = draft.avatar;
        if (avatar.startsWith("data:")) avatar = `media:${await uploadMedia(await dataUrlToBlob(avatar), "avatar")}`;
        if (!avatar.startsWith("https://")) await saveToAccount({ avatar });
        update({ avatar });
      }
      if (step === "topics") await saveToAccount({ topics: draft.topics });
      if (step === "invite") {
        ymGoal("onboarding_done");
        router.push("/app");
        return;
      }
      const to = STEPS[idx + 1];
      go(loggedIn && to === "login" ? "invite" : to);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const back = () => {
    if (idx === 0) return router.push("/");
    const to = STEPS[idx - 1];
    go(loggedIn && to === "login" ? "topics" : to);
  };

  const cta = step === "invite" ? (partner ? "Начать играть" : "Дальше") : step === "photo" && !draft.avatar ? "Дальше" : "Продолжить";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[520px] flex-col px-5">
      <header className="flex flex-col gap-4 pb-2 pt-4">
        <div className="flex items-center justify-between">
          <Logo />
          <span className="text-[13px] font-bold text-muted">{idx + 1} / {STEPS.length}</span>
        </div>
        <ProgressHeart value={(idx + 1) / STEPS.length} label={`Шаг ${idx + 1} из ${STEPS.length}`} />
      </header>

      <main className="relative flex-1 overflow-x-clip pb-36 pt-6">
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <m.section
            key={step}
            custom={dir}
            initial={{ x: dir * 60, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: dir * -60, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            aria-live="polite"
          >
            {step === "name" && <StepName value={draft.name} onChange={(name) => update({ name })} onEnter={next} />}
            {step === "photo" && <StepPhoto name={draft.name} avatar={draft.avatar} onChange={(avatar) => update({ avatar })} onSkip={() => go("games")} />}
            {step === "games" && <StepGames />}
            {step === "topics" && (
              <StepTopics
                categories={categories}
                selected={draft.topics}
                onToggle={(slug) => update({ topics: draft.topics.includes(slug) ? draft.topics.filter((t) => t !== slug) : [...draft.topics, slug] })}
              />
            )}
            {step === "login" && <StepLogin providers={providers} loggedIn={loggedIn} />}
            {step === "invite" && invite && <StepInvite invite={invite} partner={partner} />}
            {error && <p role="alert" className="mt-5 rounded-2xl bg-badge px-4 py-3 text-center text-sm font-bold text-accent">{error}</p>}
          </m.section>
        </AnimatePresence>
      </main>

      <nav
        aria-label="Навигация по шагам"
        className="fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-white via-white/95 to-white/0 pb-[max(16px,env(safe-area-inset-bottom))] pt-6"
      >
        <div className="mx-auto flex max-w-[520px] items-center gap-3 px-5">
          <button
            type="button"
            onClick={back}
            aria-label="Назад"
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#F3F0F6] text-2xl font-extrabold text-ink transition hover:bg-[#ECE7F1] active:scale-95"
          >
            ‹
          </button>
          {step !== "login" || loggedIn ? (
            <Button size="lg" className="flex-1" disabled={!canContinue || busy} onClick={next}>
              {busy ? "Сохраняем…" : cta}
            </Button>
          ) : (
            <Button size="lg" className="flex-1" disabled>Войдите, чтобы продолжить</Button>
          )}
        </div>
      </nav>
    </div>
  );
}

function Title({ emoji, children, sub }: { emoji?: string; children: React.ReactNode; sub?: string }) {
  return (
    <div className="text-center">
      {emoji && <Emoji name={emoji} size={72} className="mx-auto mb-3" priority />}
      <h1 className="text-[30px] font-extrabold leading-tight">{children}</h1>
      {sub && <p className="mx-auto mt-2 max-w-sm text-[16px] leading-snug text-muted">{sub}</p>}
    </div>
  );
}

function StepName({ value, onChange, onEnter }: { value: string; onChange: (v: string) => void; onEnter: () => void }) {
  return (
    <div className="flex flex-col items-center">
      <Title emoji="wave">Как вас зовут?</Title>
      <label htmlFor="onb-name" className="sr-only">Ваше имя</label>
      <input
        id="onb-name"
        autoFocus
        autoComplete="given-name"
        maxLength={40}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && onEnter()}
        placeholder="Ваше имя"
        className="mt-10 w-full max-w-sm border-0 border-b-[3px] border-accent bg-transparent pb-2 text-center text-[28px] font-extrabold text-ink outline-none placeholder:text-[#D9CFE0] focus:border-accent-2 focus-visible:outline-none"
      />
      <p className="mt-3 text-sm text-muted">Так вас увидит партнёр</p>
    </div>
  );
}

function StepPhoto({ name, avatar, onChange, onSkip }: { name: string; avatar: string | null; onChange: (a: string | null) => void; onSkip: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState<string | null>(null);
  const nextEmoji = () => {
    const cur = avatar?.startsWith("emoji:") ? AVATAR_EMOJIS.indexOf(avatar.slice(6)) : -1;
    onChange(`emoji:${AVATAR_EMOJIS[(cur + 1) % AVATAR_EMOJIS.length]}`);
  };
  return (
    <div className="flex flex-col items-center">
      <Title sub="Так приятнее играть вдвоём">Добавьте фото</Title>
      <m.div key={avatar ?? "none"} initial={{ scale: 0.85, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", stiffness: 300, damping: 18 }} className="mt-8">
        <Avatar avatar={avatar ?? "emoji:smile"} name={name} size={152} ring="#FFE3EF" />
      </m.div>
      <div className="mt-8 flex w-full max-w-sm flex-col gap-2.5">
        <Button variant="soft" onClick={nextEmoji}>🔄 Другой аватар</Button>
        <Button variant="soft" onClick={() => fileRef.current?.click()}>📷 Загрузить фото</Button>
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
        <button type="button" onClick={onSkip} className="mt-1 text-[15px] font-bold text-muted underline-offset-4 hover:underline">
          Пропустить
        </button>
        {err && <p role="alert" className="text-center text-sm font-bold text-accent">{err}</p>}
      </div>
    </div>
  );
}

function StepGames() {
  return (
    <div>
      <Title sub="Выбираете формат. Отвечаете по очереди и сравниваете, где совпали.">Мини-игры для двоих</Title>
      <div className="mt-6">
        <FormatCarousel compact />
      </div>
    </div>
  );
}

function StepTopics({ categories, selected, onToggle }: { categories: Props["categories"]; selected: string[]; onToggle: (slug: string) => void }) {
  return (
    <div>
      <Title sub="Выберите всё, что интересно — покажем эти игры первыми.">Темы для вас двоих</Title>
      <ul className="mt-6 flex flex-col gap-2.5">
        {categories.map((c) => {
          const on = selected.includes(c.slug);
          const pal = PASTELS[c.color];
          return (
            <li key={c.slug}>
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                onClick={() => onToggle(c.slug)}
                className="flex w-full items-center gap-3 rounded-[22px] px-4 py-3 text-left transition-[transform,box-shadow] active:scale-[0.98]"
                style={{ background: pal.bg, boxShadow: on ? `inset 0 0 0 2.5px ${pal.ink}` : undefined }}
              >
                <Emoji name={c.emoji} size={36} />
                <span className="flex-1 text-[16px] font-extrabold">{c.title}</span>
                <span className="text-[13px] font-bold" style={{ color: pal.ink }}>
                  {c.count} {plural(c.count, ["вопрос", "вопроса", "вопросов"])}
                </span>
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition ${on ? "border-transparent text-white" : "border-white bg-white/70"}`}
                  style={on ? { background: pal.ink } : undefined}
                  aria-hidden="true"
                >
                  {on && <svg viewBox="0 0 16 16" width="12" height="12"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function StepLogin({ providers, loggedIn }: { providers: ProviderFlags; loggedIn: boolean }) {
  return (
    <div className="flex flex-col items-center">
      <Title emoji="key" sub="Имя, фото и темы сохранятся в вашем аккаунте.">Войдите, чтобы сохранить прогресс</Title>
      <div className="mt-8 w-full max-w-sm">
        {loggedIn ? (
          <p className="rounded-2xl bg-mint px-4 py-3 text-center font-bold">Вы уже вошли ✓</p>
        ) : (
          <AuthButtons returnTo="/onboarding?step=invite" providers={providers} />
        )}
        <p className="mt-4 text-center text-xs leading-relaxed text-muted">
          Продолжая, вы принимаете <a href="/legal/offer" className="underline">оферту</a> и{" "}
          <a href="/legal/privacy" className="underline">политику конфиденциальности</a>.
        </p>
      </div>
    </div>
  );
}

function StepInvite({ invite, partner }: { invite: { code: string; url: string }; partner: Props["partner"] }) {
  if (partner) {
    return (
      <div className="flex flex-col items-center text-center">
        <Title emoji="party" sub="Можно начинать — стартовые игры уже ждут.">{`Вы в паре с ${partner.name || "партнёром"}!`}</Title>
        <div className="mt-8"><Avatar avatar={partner.avatar} name={partner.name} size={120} ring="#FFE3EF" /></div>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center">
      <Title emoji="letter" sub="Отправьте ссылку — как только партнёр войдёт, вы окажетесь в одной паре.">Пригласите партнёра</Title>
      <div className="mt-8 w-full max-w-sm">
        <ShareInvite url={invite.url} code={invite.code} />
      </div>
    </div>
  );
}
