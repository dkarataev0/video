"use client";
import { AnimatePresence, m } from "framer-motion";
import { useEffect, useRef, useState } from "react";

const OPTIONS = ["Эмоциональная открытость", "Физическое доверие"];

/** Мини-превью вопроса стартера с зацикленной анимацией выбора */
export function StarterPreview() {
  const [pick, setPick] = useState<number | null>(null);
  const [auto, setAuto] = useState(true);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!auto) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let i = 0;
    const seq = [null, 0, null, 1];
    const t = setInterval(() => {
      i = (i + 1) % seq.length;
      setPick(seq[i]);
    }, 1400);
    return () => clearInterval(t);
  }, [auto]);

  return (
    <div ref={ref} className="rounded-[22px] bg-white/90 p-4 shadow-[0_10px_24px_rgba(217,105,46,0.12)]">
      <p className="text-[15px] font-extrabold leading-snug">Близость для тебя — это…</p>
      <div className="mt-3 flex flex-col gap-2.5" role="radiogroup" aria-label="Пример вопроса">
        {OPTIONS.map((o, i) => {
          const on = pick === i;
          return (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => { setAuto(false); setPick(i); }}
              className={`relative flex h-11 items-center justify-between overflow-hidden rounded-full border-2 px-4 text-left text-sm font-bold transition-colors ${on ? "border-accent text-white" : "border-[#F2E4D9] bg-white text-ink"}`}
            >
              <AnimatePresence>
                {on && (
                  <m.span
                    layoutId="starter-pick"
                    className="absolute inset-0 bg-accent-gradient"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  />
                )}
              </AnimatePresence>
              <span className="relative">{o}</span>
              <m.span
                className="relative text-base"
                animate={{ scale: on ? 1 : 0, rotate: on ? 0 : -45 }}
                transition={{ type: "spring", stiffness: 500, damping: 22 }}
                aria-hidden="true"
              >
                💗
              </m.span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
