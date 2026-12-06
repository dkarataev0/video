"use client";
import { useEffect, useRef, useState } from "react";

const COLORS = ["#2D2A32", "#D63D86", "#3A7BD5", "#2E9A6A", "#F2A33A", "#8B5CF6"];
const SIZES = [4, 8, 16];
type Stroke = { color: string; size: number; erase: boolean; pts: [number, number][] };

/** Холст для формата «Рисовать»: пальцем или мышью, цвета, толщина, ластик, отмена */
export function DrawCanvas({ onReady, onEmptyChange }: { onReady: (fn: () => Promise<Blob | null>) => void; onEmptyChange: (empty: boolean) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const drawing = useRef<Stroke | null>(null);
  const [color, setColor] = useState(COLORS[1]);
  const [size, setSize] = useState(SIZES[1]);
  const [erase, setErase] = useState(false);
  const [count, setCount] = useState(0);

  const redraw = () => {
    const c = ref.current!;
    const ctx = c.getContext("2d")!;
    const dpr = c.width / c.clientWidth;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const s of [...strokes.current, ...(drawing.current ? [drawing.current] : [])]) {
      ctx.strokeStyle = s.erase ? "#fff" : s.color;
      ctx.lineWidth = s.erase ? s.size * 2.5 : s.size;
      ctx.beginPath();
      s.pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      if (s.pts.length === 1) ctx.lineTo(s.pts[0][0] + 0.1, s.pts[0][1]);
      ctx.stroke();
    }
  };

  useEffect(() => {
    const c = ref.current!;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.round(c.clientWidth * dpr);
      c.height = Math.round(c.clientHeight * dpr);
      redraw();
    };
    resize();
    window.addEventListener("resize", resize);
    const stop = (e: TouchEvent) => e.preventDefault();
    c.addEventListener("touchstart", stop, { passive: false });
    c.addEventListener("touchmove", stop, { passive: false });
    onReady(
      () =>
        new Promise((res) => {
          // экспортируем в фиксированном размере, чтобы рисунки пары выглядели одинаково
          const out = document.createElement("canvas");
          out.width = 900;
          out.height = Math.round((900 * c.height) / c.width);
          const ctx = out.getContext("2d")!;
          ctx.drawImage(c, 0, 0, out.width, out.height);
          out.toBlob((b) => res(b), "image/webp", 0.9);
        }),
    );
    return () => {
      window.removeEventListener("resize", resize);
      c.removeEventListener("touchstart", stop);
      c.removeEventListener("touchmove", stop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => onEmptyChange(count === 0), [count, onEmptyChange]);

  const point = (e: React.PointerEvent): [number, number] => {
    const r = ref.current!.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  return (
    <div className="flex flex-col gap-3">
      <canvas
        ref={ref}
        role="img"
        aria-label="Холст для рисования"
        className="aspect-[4/3] w-full touch-none select-none overscroll-contain rounded-[26px] bg-white shadow-[inset_0_0_0_2px_var(--line)]"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drawing.current = { color, size, erase, pts: [point(e)] };
          redraw();
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          drawing.current.pts.push(point(e));
          redraw();
        }}
        onPointerUp={() => {
          if (!drawing.current) return;
          strokes.current.push(drawing.current);
          drawing.current = null;
          setCount(strokes.current.length);
          redraw();
        }}
        onPointerCancel={() => { drawing.current = null; redraw(); }}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1" role="radiogroup" aria-label="Цвет">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={!erase && color === c}
              aria-label={`Цвет ${c}`}
              onClick={() => { setColor(c); setErase(false); }}
              className="h-11 w-11 rounded-full transition-transform"
              style={{ background: c, boxShadow: !erase && color === c ? `0 0 0 3px var(--bg), 0 0 0 5px ${c}` : undefined, transform: !erase && color === c ? "scale(1.05)" : undefined }}
            />
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          {SIZES.map((s) => (
            <button key={s} type="button" aria-label={`Толщина ${s}`} aria-pressed={size === s} onClick={() => setSize(s)} className={`flex h-11 w-11 items-center justify-center rounded-full ${size === s ? "bg-badge" : "bg-soft"}`}>
              <span className="rounded-full bg-ink" style={{ width: s / 1.4 + 2, height: s / 1.4 + 2 }} />
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-2">
        <ToolBtn on={erase} onClick={() => setErase(!erase)}>🧽 Ластик</ToolBtn>
        <ToolBtn onClick={() => { strokes.current.pop(); setCount(strokes.current.length); redraw(); }} disabled={!count}>↩️ Отменить</ToolBtn>
        <ToolBtn onClick={() => { strokes.current = []; setCount(0); redraw(); }} disabled={!count}>🗑 Очистить</ToolBtn>
      </div>
    </div>
  );
}

function ToolBtn({ on, children, ...p }: React.ComponentProps<"button"> & { on?: boolean }) {
  return (
    <button type="button" aria-pressed={on} className={`h-11 flex-1 rounded-full text-[13px] font-extrabold transition disabled:opacity-40 ${on ? "bg-accent text-white" : "bg-soft text-ink"}`} {...p}>
      {children}
    </button>
  );
}
