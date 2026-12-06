"use client";
import { m } from "framer-motion";

/** Прогресс-бар: пройденное — розовое, остаток — штриховка, на границе едет сердечко */
export function ProgressHeart({ value, label }: { value: number; label: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      className="relative h-3 w-full rounded-full stripes"
    >
      <m.div
        className="absolute inset-y-0 left-0 rounded-full bg-accent-gradient"
        initial={false}
        animate={{ width: `${pct}%` }}
        transition={{ type: "spring", stiffness: 120, damping: 20 }}
      />
      <m.div
        className="absolute top-1/2 -ml-3 -mt-3 h-6 w-6"
        initial={false}
        animate={{ left: `${pct}%` }}
        transition={{ type: "spring", stiffness: 120, damping: 20 }}
        aria-hidden="true"
      >
        <m.svg
          viewBox="0 0 32 32"
          width="24"
          height="24"
          animate={{ scale: [1, 1.18, 1] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
          style={{ filter: "drop-shadow(0 3px 6px rgba(214,61,134,.35))" }}
        >
          <path d="M16 28.2c-.5 0-1-.2-1.4-.5C8.4 22.6 3 18.2 3 11.9 3 8 6 5 9.8 5c2.5 0 4.6 1.3 6.2 3.4C17.6 6.3 19.7 5 22.2 5 26 5 29 8 29 11.9c0 6.3-5.4 10.7-11.6 15.8-.4.3-.9.5-1.4.5z" fill="#D63D86" stroke="#fff" strokeWidth="2.5" />
        </m.svg>
      </m.div>
    </div>
  );
}
