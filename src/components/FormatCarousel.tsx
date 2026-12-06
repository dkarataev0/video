"use client";
import { m, type PanInfo } from "framer-motion";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { FORMATS, PASTELS } from "@/lib/catalog";
import { Emoji } from "./ui/Emoji";

const N = FORMATS.length;

/** Кратчайшее «круговое» смещение карточки i относительно активной */
function offsetOf(i: number, active: number) {
  let d = i - active;
  if (d > N / 2) d -= N;
  if (d < -N / 2) d += N;
  return d;
}

export function FormatCarousel({ autoPlay = true, compact = false }: { autoPlay?: boolean; compact?: boolean }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(true);
  const rootRef = useRef<HTMLDivElement>(null);
  const id = useId();

  const go = useCallback((dir: number) => setActive((a) => (a + dir + N) % N), []);

  // Автопрокрутка только когда карусель на экране, вкладка активна и пользователь не взаимодействует
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.3 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!autoPlay || paused || !visible) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      if (!document.hidden) go(1);
    }, 3200);
    return () => clearInterval(t);
  }, [autoPlay, paused, visible, go]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    const swipe = info.offset.x + info.velocity.x * 0.2;
    if (swipe < -40) go(1);
    else if (swipe > 40) go(-1);
  };

  const cardW = compact ? 200 : 228;
  const cardH = compact ? 250 : 290;

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription="карусель"
      aria-label="Форматы мини-игр"
      className="relative mx-auto w-full max-w-[560px] select-none"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") { e.preventDefault(); go(1); }
        if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); }
      }}
    >
      <m.div
        className="relative touch-pan-y"
        style={{ height: cardH + 24, perspective: 1100 }}
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.18}
        onDragStart={() => setPaused(true)}
        onDragEnd={(e, i) => { onDragEnd(e, i); setPaused(false); }}
        aria-live={paused || !autoPlay ? "polite" : "off"}
        id={`${id}-slides`}
      >
        {FORMATS.map((f, i) => {
          const off = offsetOf(i, active);
          const abs = Math.abs(off);
          const pal = PASTELS[f.color];
          const hidden = abs > 2;
          return (
            <m.div
              key={f.key}
              role="group"
              aria-roledescription="слайд"
              aria-label={`${i + 1} из ${N}: ${f.title}`}
              aria-hidden={off !== 0}
              className="absolute left-1/2 top-2 overflow-hidden rounded-[28px] p-5 shadow-[0_18px_40px_rgba(73,52,102,0.12)]"
              style={{ width: cardW, height: cardH, marginLeft: -cardW / 2, background: pal.bg, zIndex: 10 - abs, transformStyle: "preserve-3d" }}
              initial={false}
              animate={{
                x: `${off * (compact ? 52 : 58)}%`,
                scale: 1 - abs * 0.14,
                rotateY: off * -16,
                opacity: hidden ? 0 : 1,
                filter: abs === 0 ? "saturate(1)" : "saturate(0.85)",
              }}
              transition={{ type: "spring", stiffness: 260, damping: 30 }}
              onClick={() => off !== 0 && setActive(i)}
            >
              {f.trend && (
                <span className="absolute right-4 top-4 rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-extrabold text-accent">
                  🔥 тренд
                </span>
              )}
              <div className="relative mx-auto mt-4 flex h-[58%] items-center justify-center">
                <span className="absolute h-28 w-28 rounded-full bg-white/60 blur-xl" />
                <Emoji name={f.emoji} size={compact ? 96 : 110} className="relative drop-shadow-[0_12px_14px_rgba(0,0,0,0.12)]" />
                <Emoji name={f.extras[0]} size={40} className="absolute left-1 top-1 -rotate-12 animate-float" />
                <Emoji name={f.extras[1]} size={34} className="absolute bottom-1 right-2 rotate-12 animate-float [animation-delay:-6s]" />
              </div>
              <p className="mt-3 text-center text-[19px] font-extrabold leading-tight" style={{ color: "#2D2A32" }}>
                {f.title}
              </p>
              {!compact && <p className="mt-1 line-clamp-2 text-center text-[13px] leading-snug text-muted">{f.short}</p>}
            </m.div>
          );
        })}
      </m.div>

      <div className="mt-4 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => go(-1)}
          aria-controls={`${id}-slides`}
          aria-label="Предыдущий формат"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-ink shadow-[var(--shadow-soft)] transition hover:scale-105"
        >
          <Chevron dir="left" />
        </button>
        <div className="flex items-center gap-0.5" aria-label="Выбор слайда" role="group">
          {FORMATS.map((f, i) => (
            <button
              key={f.key}
              type="button"
              aria-current={i === active ? "true" : undefined}
              aria-label={`Слайд ${i + 1}: ${f.title}`}
              aria-controls={`${id}-slides`}
              onClick={() => setActive(i)}
              className="flex h-6 min-w-6 items-center justify-center"
            >
              <span
                className={`block h-2 rounded-full transition-all duration-300 ${i === active ? "w-5 bg-accent" : "w-2 bg-[#E6DDEA]"}`}
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => go(1)}
          aria-controls={`${id}-slides`}
          aria-label="Следующий формат"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-ink shadow-[var(--shadow-soft)] transition hover:scale-105"
        >
          <Chevron dir="right" />
        </button>
      </div>
    </div>
  );
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" style={{ transform: dir === "left" ? "rotate(180deg)" : undefined }}>
      <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
