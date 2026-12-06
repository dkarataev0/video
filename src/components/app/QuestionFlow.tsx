"use client";
import { AnimatePresence, m } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { Emoji } from "../ui/Emoji";
import { ymGoal } from "../Metrika";
import { DrawCanvas } from "./DrawCanvas";
import { FORMAT_BY_KEY, PASTELS, type FormatKey } from "@/lib/catalog";
import type { AnswerValue } from "@/lib/answers";
import { compressImage, uploadMedia } from "@/lib/image";

type Person = { name: string; avatar: string | null };
type Props = {
  game: { id: string; slug: string; title: string; format: FormatKey };
  questions: { id: string; text: string; options: string[] }[];
  answers: Record<string, AnswerValue | null>;
  me: Person;
  partner: Person | null;
};

export function QuestionFlow({ game, questions, answers: initial, me, partner }: Props) {
  const router = useRouter();
  const f = FORMAT_BY_KEY[game.format];
  const pal = PASTELS[f.color];
  const [answers, setAnswers] = useState(initial);
  const firstOpen = Math.max(0, questions.findIndex((q) => !initial[q.id]));
  const [i, setI] = useState(firstOpen);
  const [dir, setDir] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const q = questions[i];
  const current = answers[q.id];

  const move = (to: number) => {
    setDir(to > i ? 1 : -1);
    setI(to);
    setError(null);
  };

  const submit = async (value: AnswerValue) => {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/answers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ questionId: q.id, value }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || "Не удалось сохранить ответ");
      const next = { ...answers, [q.id]: value };
      setAnswers(next);
      const nextOpen = questions.findIndex((x, k) => k > i && !next[x.id]);
      const anyOpen = questions.findIndex((x) => !next[x.id]);
      if (nextOpen >= 0) move(nextOpen);
      else if (anyOpen >= 0) move(anyOpen);
      else {
        ymGoal("game_completed", { format: game.format });
        router.refresh();
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const answeredCount = questions.filter((x) => answers[x.id]).length;

  return (
    <div className="flex min-h-[calc(100dvh-8rem)] flex-col pt-2">
      <div className="flex items-center gap-3">
        <Link href="/app" aria-label="Закрыть игру" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F3F0F6] text-xl font-extrabold">×</Link>
        <div className="flex flex-1 gap-1" role="progressbar" aria-label="Прогресс игры" aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={answeredCount}>
          {questions.map((x, k) => (
            <button
              key={x.id}
              type="button"
              aria-label={`Вопрос ${k + 1}${answers[x.id] ? ", отвечен" : ""}`}
              onClick={() => move(k)}
              className={`h-2 flex-1 rounded-full transition-colors ${k === i ? "bg-accent" : answers[x.id] ? "bg-accent/40" : "bg-[#EEE7F2]"}`}
            />
          ))}
        </div>
        <span className="w-12 text-right text-sm font-bold text-muted">{i + 1}/{questions.length}</span>
      </div>

      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <m.div
          key={q.id}
          custom={dir}
          initial={{ x: dir * 50, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: dir * -50, opacity: 0 }}
          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-1 flex-col"
        >
          <div className="mt-5 rounded-[28px] p-5 text-center" style={{ background: pal.bg }}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold tracking-wider" style={{ color: pal.ink }}>{f.label}</span>
              <Emoji name={f.emoji} size={40} />
            </div>
            <h1 className="mt-2 text-[24px] font-extrabold leading-tight">{q.text}</h1>
            <p className="mt-1 text-[13px] font-bold text-muted">{game.title}</p>
          </div>

          <div className="mt-5 flex-1">
            {f.input === "options" && (
              <OptionsInput
                key={q.id}
                format={game.format}
                options={q.options}
                custom={f.custom}
                current={current ?? null}
                me={me}
                partner={partner}
                busy={busy}
                onSubmit={submit}
              />
            )}
            {f.input === "text" && <TextInput key={q.id} current={current ?? null} busy={busy} onSubmit={submit} />}
            {f.input === "draw" && <DrawInput key={q.id} busy={busy} setBusy={setBusy} onSubmit={submit} onError={setError} hasAnswer={!!current} />}
            {f.input === "photo" && <PhotoInput key={q.id} current={current ?? null} busy={busy} setBusy={setBusy} onSubmit={submit} onError={setError} />}
            {error && <p role="alert" className="mt-4 rounded-2xl bg-badge px-4 py-3 text-center text-sm font-bold text-accent">{error}</p>}
          </div>
        </m.div>
      </AnimatePresence>

      <p className="mt-6 text-center text-xs text-muted">🔒 Ответ увидит только {partner?.name ?? "ваш партнёр"} — после того, как ответит сам(а)</p>
    </div>
  );
}

function OptionsInput({
  format, options, custom, current, me, partner, busy, onSubmit,
}: {
  format: FormatKey; options: string[]; custom: boolean; current: AnswerValue | null; me: Person; partner: Person | null; busy: boolean;
  onSubmit: (v: AnswerValue) => void;
}) {
  const [own, setOwn] = useState(current?.kind === "text");
  const [text, setText] = useState(current?.kind === "text" ? current.text : "");
  const [picked, setPicked] = useState<string | null>(current?.kind === "option" ? current.value : null);
  const two = options.length === 2 && format !== "WHO_MORE";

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
                setOwn(false);
                setPicked(o);
                setTimeout(() => onSubmit({ kind: "option", value: o }), 220);
              }}
              className={`relative flex items-center gap-3 overflow-hidden rounded-[22px] border-2 px-5 text-left font-extrabold transition-colors ${two ? "min-h-28 flex-col justify-center text-center text-[18px]" : "min-h-14 text-[16px]"} ${on ? "border-transparent text-white" : "border-line bg-white text-ink hover:border-[#E6D6E4]"}`}
            >
              {on && <m.span layoutId="opt-on" className="absolute inset-0 bg-accent-gradient" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
              {who && <Avatar avatar={who.avatar} name={who.name} size={36} className="relative" ring="transparent" />}
              <span className="relative py-3">{who ? (o === "Я" ? `Я (${me.name})` : who.name) : o}</span>
            </m.button>
          );
        })}
      </div>
      {custom && (
        <div className="mt-1">
          {!own ? (
            <button type="button" onClick={() => setOwn(true)} className="w-full rounded-[22px] border-2 border-dashed border-[#E6DDEA] px-5 py-3.5 text-[15px] font-extrabold text-muted hover:text-ink">
              ✍️ Свой ответ
            </button>
          ) : (
            <form
              className="flex flex-col gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (text.trim()) onSubmit({ kind: "text", text: text.trim() });
              }}
            >
              <label htmlFor="own" className="sr-only">Свой ответ</label>
              <input
                id="own"
                autoFocus
                maxLength={120}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Напишите свой вариант"
                className="h-14 rounded-[22px] border-2 border-accent/50 bg-white px-5 text-[16px] font-bold outline-none focus:border-accent"
              />
              <Button type="submit" disabled={!text.trim() || busy}>Ответить</Button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

function TextInput({ current, busy, onSubmit }: { current: AnswerValue | null; busy: boolean; onSubmit: (v: AnswerValue) => void }) {
  const [text, setText] = useState(current?.kind === "text" ? current.text : "");
  return (
    <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); if (text.trim()) onSubmit({ kind: "text", text: text.trim() }); }}>
      <label htmlFor="deep" className="sr-only">Ваш ответ</label>
      <textarea
        id="deep"
        autoFocus
        rows={6}
        maxLength={1000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Ответьте честно — увидит только партнёр"
        className="resize-none rounded-[24px] border-2 border-line bg-white p-5 text-[16px] leading-relaxed outline-none focus:border-accent/60"
      />
      <div className="flex items-center justify-between text-xs text-muted"><span>{text.length}/1000</span></div>
      <Button type="submit" size="lg" disabled={!text.trim() || busy}>{busy ? "Сохраняем…" : "Ответить ›"}</Button>
    </form>
  );
}

function DrawInput({ busy, setBusy, onSubmit, onError, hasAnswer }: { busy: boolean; setBusy: (b: boolean) => void; onSubmit: (v: AnswerValue) => void; onError: (e: string) => void; hasAnswer: boolean }) {
  const getBlob = useRef<(() => Promise<Blob | null>) | null>(null);
  const [empty, setEmpty] = useState(true);
  return (
    <div className="flex flex-col gap-3">
      <DrawCanvas onReady={(fn) => (getBlob.current = fn)} onEmptyChange={setEmpty} />
      {hasAnswer && <p className="text-center text-xs text-muted">Вы уже нарисовали ответ — новый рисунок заменит его.</p>}
      <Button
        size="lg"
        disabled={empty || busy}
        onClick={async () => {
          const blob = await getBlob.current?.();
          if (!blob) return;
          setBusy(true);
          try {
            const id = await uploadMedia(blob, "answer");
            onSubmit({ kind: "media", mediaId: id });
          } catch (e) {
            onError((e as Error).message);
            setBusy(false);
          }
        }}
      >
        {busy ? "Отправляем…" : "Готово ›"}
      </Button>
    </div>
  );
}

function PhotoInput({ current, busy, setBusy, onSubmit, onError }: { current: AnswerValue | null; busy: boolean; setBusy: (b: boolean) => void; onSubmit: (v: AnswerValue) => void; onError: (e: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(current?.kind === "media" ? `/api/media/${current.mediaId}` : null);
  return (
    <div className="flex flex-col gap-3">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="relative flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-[26px] border-2 border-dashed border-[#E6DDEA] bg-[#FBF9FC]"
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
            setPreview(URL.createObjectURL(b));
          } catch {
            onError("Не получилось открыть фото");
          }
        }}
      />
      {preview && (
        <Button variant="soft" onClick={() => inputRef.current?.click()}>Выбрать другое</Button>
      )}
      <Button
        size="lg"
        disabled={!blob || busy}
        onClick={async () => {
          if (!blob) return;
          setBusy(true);
          try {
            const id = await uploadMedia(blob, "answer");
            onSubmit({ kind: "media", mediaId: id });
          } catch (e) {
            onError((e as Error).message);
            setBusy(false);
          }
        }}
      >
        {busy ? "Отправляем…" : "Отправить ›"}
      </Button>
    </div>
  );
}
