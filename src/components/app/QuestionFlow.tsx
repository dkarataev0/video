"use client";
import { AnimatePresence, m } from "framer-motion";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "../ui/Avatar";
import { Emoji } from "../ui/Emoji";
import { ymGoal } from "../Metrika";
import { DrawCanvas } from "./DrawCanvas";
import { useMainButton } from "../tma/BottomButtons";
import { useBackHandler } from "../tma/TelegramProvider";
import { FORMAT_BY_KEY, PASTELS, type FormatKey } from "@/lib/catalog";
import type { AnswerValue } from "@/lib/answers";
import { compressImage } from "@/lib/image";
import { api, uploadMedia } from "@/lib/tg/api";
import { cloud, haptic, setClosingConfirmation } from "@/lib/tg/webapp";
import { useMediaUrl } from "@/lib/tg/hooks";

type Person = { name: string; avatar: string | null };
type Props = {
  game: { id: string; slug: string; title: string; format: FormatKey };
  questions: { id: string; text: string; options: string[] }[];
  answers: Record<string, AnswerValue | null>;
  me: Person;
  partner: Person | null;
  onDone: () => void;
};

/** Черновики текстовых ответов — в CloudStorage, чтобы не терялись при закрытии */
const draftKey = (qid: string) => `draft_${qid}`.slice(0, 128);

export function QuestionFlow({ game, questions, answers: initial, me, partner, onDone }: Props) {
  const router = useRouter();
  const f = FORMAT_BY_KEY[game.format];
  const pal = PASTELS[f.color];
  const [answers, setAnswers] = useState(initial);
  const [i, setI] = useState(() => Math.max(0, questions.findIndex((q) => !initial[q.id])));
  const [dir, setDir] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // что отправит MainButton (текст, рисунок, фото, свой ответ)
  const [pending, setPending] = useState<{ label: string; get: () => Promise<AnswerValue | null> } | null>(null);
  const q = questions[i];
  const current = answers[q.id];

  // Пока пользователь отвечает — подтверждение перед закрытием Mini App
  useEffect(() => {
    setClosingConfirmation(true);
    return () => setClosingConfirmation(false);
  }, []);

  const move = (to: number) => {
    setDir(to > i ? 1 : -1);
    setI(to);
    setError(null);
    setPending(null);
  };
  useBackHandler(() => (i > 0 ? move(i - 1) : router.back()));

  const submit = async (value: AnswerValue) => {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ completed: boolean }>("/api/answers", { method: "POST", json: { questionId: q.id, value } });
      cloud.remove(draftKey(q.id));
      const next = { ...answers, [q.id]: value };
      setAnswers(next);
      const nextOpen = questions.findIndex((x, k) => k > i && !next[x.id]);
      const anyOpen = questions.findIndex((x) => !next[x.id]);
      if (nextOpen >= 0) move(nextOpen);
      else if (anyOpen >= 0) move(anyOpen);
      else {
        if (r.completed) ymGoal("game_completed", { format: game.format });
        haptic.success();
        setClosingConfirmation(false);
        onDone();
      }
    } catch (e) {
      setError((e as Error).message);
      haptic.error();
    } finally {
      setBusy(false);
    }
  };

  useMainButton(
    pending
      ? {
          text: pending.label,
          loading: busy,
          onClick: async () => {
            setBusy(true);
            try {
              const v = await pending.get();
              if (v) await submit(v);
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          },
        }
      : null,
  );

  const answeredCount = questions.filter((x) => answers[x.id]).length;

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-3">
        <div className="flex flex-1 gap-1" role="progressbar" aria-label="Прогресс игры" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={answeredCount}>
          {questions.map((x, k) => (
            <button
              key={x.id}
              type="button"
              aria-label={`Вопрос ${k + 1}${answers[x.id] ? ", отвечен" : ""}`}
              onClick={() => move(k)}
              className="flex h-11 flex-1 items-center"
            >
              <span className={`block h-2 w-full rounded-full transition-colors ${k === i ? "bg-accent" : answers[x.id] ? "bg-accent/40" : "bg-line"}`} />
            </button>
          ))}
        </div>
        <span className="w-12 text-right text-sm font-bold text-muted">{i + 1}/{questions.length}</span>
      </div>

      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <m.div
          key={q.id}
          initial={{ x: dir * 50, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: dir * -50, opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col"
        >
          <div className="mt-3 rounded-[28px] p-5 text-center" style={{ background: pal.bg }}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold tracking-wider" style={{ color: pal.ink }}>{f.label}</span>
              <Emoji name={f.emoji} size={40} />
            </div>
            <h1 className="mt-2 text-[24px] font-extrabold leading-tight">{q.text}</h1>
            <p className="mt-1 text-[13px] font-bold text-muted">{game.title}</p>
          </div>

          <div className="mt-5">
            {f.input === "options" && (
              <OptionsInput key={q.id} qid={q.id} format={game.format} options={q.options} custom={f.custom} current={current ?? null} me={me} partner={partner} busy={busy} onSubmit={submit} setPending={setPending} />
            )}
            {f.input === "text" && <TextInput key={q.id} qid={q.id} current={current ?? null} setPending={setPending} />}
            {f.input === "draw" && <DrawInput key={q.id} hasAnswer={!!current} setPending={setPending} />}
            {f.input === "photo" && <PhotoInput key={q.id} current={current ?? null} setPending={setPending} onError={setError} />}
            {error && <p role="alert" className="mt-4 rounded-2xl bg-badge px-4 py-3 text-center text-sm font-bold text-accent">{error}</p>}
          </div>
        </m.div>
      </AnimatePresence>

      <p className="mt-6 text-center text-xs text-muted">🔒 Ответ увидит только {partner?.name ?? "ваш партнёр"} — после того, как ответит сам(а)</p>
    </div>
  );
}

type SetPending = (p: { label: string; get: () => Promise<AnswerValue | null> } | null) => void;

function useCloudDraft(qid: string, initial: string, set: (v: string) => void) {
  const loaded = useRef(false);
  useEffect(() => {
    if (initial) { loaded.current = true; return; }
    cloud.get(draftKey(qid)).then((v) => {
      loaded.current = true;
      if (v) set(v);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qid]);
  return (v: string) => {
    if (!loaded.current) return;
    if (v) cloud.set(draftKey(qid), v);
    else cloud.remove(draftKey(qid));
  };
}

function OptionsInput({
  qid, format, options, custom, current, me, partner, busy, onSubmit, setPending,
}: {
  qid: string; format: FormatKey; options: string[]; custom: boolean; current: AnswerValue | null; me: Person; partner: Person | null; busy: boolean;
  onSubmit: (v: AnswerValue) => void; setPending: SetPending;
}) {
  const [own, setOwn] = useState(current?.kind === "text");
  const [text, setText] = useState(current?.kind === "text" ? current.text : "");
  const [picked, setPicked] = useState<string | null>(current?.kind === "option" ? current.value : null);
  const saveDraft = useCloudDraft(qid, text, setText);
  const two = options.length === 2 && format !== "WHO_MORE";

  useEffect(() => {
    setPending(own && text.trim() ? { label: "Ответить", get: async () => ({ kind: "text", text: text.trim() }) } : null);
  }, [own, text, setPending]);

  return (
    <div className="flex flex-col gap-2.5">
      <div className={two ? "grid grid-cols-2 gap-2.5" : "flex flex-col gap-2.5"} role="radiogroup" aria-label="Варианты ответа">
        {options.map((o) => {
          const on = picked === o && !own;
          const who = format === "WHO_MORE" ? (o === "Я" ? me : o === "Партнёр" ? partner ?? { name: "Партнёр", avatar: null } : null) : null;
          return (
            <m.button
              key={o}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={busy}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                haptic.light();
                setOwn(false);
                setPicked(o);
                setTimeout(() => onSubmit({ kind: "option", value: o }), 220);
              }}
              className={`relative flex items-center gap-3 overflow-hidden rounded-[22px] border-2 px-5 text-left font-extrabold transition-colors ${two ? "min-h-28 flex-col justify-center text-center text-[18px]" : "min-h-14 text-[16px]"} ${on ? "border-transparent text-white" : "border-line bg-card text-ink"}`}
            >
              {on && <m.span layoutId="opt-on" className="absolute inset-0 bg-accent-gradient" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
              {who && <Avatar avatar={who.avatar} name={who.name} size={36} className="relative" ring="transparent" />}
              <span className="relative py-3">{who ? (o === "Я" ? `Я (${me.name})` : who.name) : o}</span>
            </m.button>
          );
        })}
      </div>
      {custom &&
        (!own ? (
          <button type="button" onClick={() => setOwn(true)} className="min-h-14 w-full rounded-[22px] border-2 border-dashed border-line px-5 text-[15px] font-extrabold text-muted">
            ✍️ Свой ответ
          </button>
        ) : (
          <div>
            <label htmlFor="own" className="sr-only">Свой ответ</label>
            <input
              id="own"
              autoFocus
              maxLength={120}
              value={text}
              onChange={(e) => { setText(e.target.value); saveDraft(e.target.value); }}
              placeholder="Напишите свой вариант"
              enterKeyHint="send"
              onKeyDown={(e) => e.key === "Enter" && text.trim() && onSubmit({ kind: "text", text: text.trim() })}
              className="h-14 w-full rounded-[22px] border-2 border-accent/50 bg-card px-5 text-[16px] font-bold outline-none focus:border-accent"
            />
          </div>
        ))}
    </div>
  );
}

function TextInput({ qid, current, setPending }: { qid: string; current: AnswerValue | null; setPending: SetPending }) {
  const [text, setText] = useState(current?.kind === "text" ? current.text : "");
  const saveDraft = useCloudDraft(qid, text, setText);
  useEffect(() => {
    setPending(text.trim() ? { label: "Ответить", get: async () => ({ kind: "text", text: text.trim() }) } : null);
  }, [text, setPending]);
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="deep" className="sr-only">Ваш ответ</label>
      <textarea
        id="deep"
        rows={6}
        maxLength={1000}
        value={text}
        onChange={(e) => { setText(e.target.value); saveDraft(e.target.value); }}
        placeholder="Ответьте честно — увидит только партнёр. Черновик сохранится, даже если закрыть приложение."
        className="resize-none rounded-[24px] border-2 border-line bg-card p-5 text-[16px] leading-relaxed outline-none focus:border-accent/60"
      />
      <span className="text-right text-xs text-muted">{text.length}/1000</span>
    </div>
  );
}

function DrawInput({ hasAnswer, setPending }: { hasAnswer: boolean; setPending: SetPending }) {
  const getBlob = useRef<(() => Promise<Blob | null>) | null>(null);
  const [empty, setEmpty] = useState(true);
  useEffect(() => {
    setPending(
      empty
        ? null
        : {
            label: "Готово",
            get: async () => {
              const blob = await getBlob.current?.();
              return blob ? { kind: "media", mediaId: await uploadMedia(blob, "answer") } : null;
            },
          },
    );
  }, [empty, setPending]);
  return (
    <div className="flex flex-col gap-3">
      <DrawCanvas onReady={(fn) => (getBlob.current = fn)} onEmptyChange={setEmpty} />
      {hasAnswer && <p className="text-center text-xs text-muted">Вы уже нарисовали ответ — новый рисунок заменит его.</p>}
    </div>
  );
}

function PhotoInput({ current, setPending, onError }: { current: AnswerValue | null; setPending: SetPending; onError: (e: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [local, setLocal] = useState<string | null>(null);
  const saved = useMediaUrl(current?.kind === "media" ? `/api/media/${current.mediaId}` : null);
  const preview = local ?? saved;
  useEffect(() => {
    setPending(blob ? { label: "Отправить", get: async () => ({ kind: "media", mediaId: await uploadMedia(blob, "answer") }) } : null);
  }, [blob, setPending]);
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-[26px] border-2 border-dashed border-line bg-soft"
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt="Выбранное фото" className="h-full w-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-2 text-muted">
            <Emoji name="camera" size={64} />
            <span className="font-extrabold">Сделать или выбрать фото</span>
          </span>
        )}
      </button>
      {preview && <p className="text-center text-xs text-muted">Нажмите на фото, чтобы выбрать другое</p>}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            const b = await compressImage(f, 1280, 0.82);
            setBlob(b);
            setLocal(URL.createObjectURL(b));
          } catch {
            onError("Не получилось открыть фото");
          }
        }}
      />
    </div>
  );
}
