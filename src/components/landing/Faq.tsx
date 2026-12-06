"use client";
import { AnimatePresence, m } from "framer-motion";
import { useId, useState } from "react";

export type FaqItem = { q: string; a: string };

export function Faq({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState<number | null>(0);
  const id = useId();
  return (
    <div className="flex flex-col gap-3">
      {items.map((it, i) => {
        const on = open === i;
        return (
          <div key={it.q} className="rounded-[24px] bg-white shadow-[var(--shadow-soft)] ring-1 ring-[#F3EEF6]">
            <h3>
              <button
                type="button"
                id={`${id}-q${i}`}
                aria-expanded={on}
                aria-controls={`${id}-a${i}`}
                onClick={() => setOpen(on ? null : i)}
                className="flex w-full items-center justify-between gap-4 rounded-[24px] px-5 py-4 text-left text-[17px] font-extrabold"
              >
                {it.q}
                <m.span
                  aria-hidden="true"
                  animate={{ rotate: on ? 45 : 0 }}
                  transition={{ type: "spring", stiffness: 400, damping: 26 }}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-badge text-2xl font-bold leading-none text-accent"
                >
                  +
                </m.span>
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {on && (
                <m.div
                  id={`${id}-a${i}`}
                  role="region"
                  aria-labelledby={`${id}-q${i}`}
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                  className="overflow-hidden"
                >
                  <p className="px-5 pb-5 text-[15px] leading-relaxed text-muted">{it.a}</p>
                </m.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
