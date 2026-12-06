"use client";
import { animate, m, useMotionValue, useTransform } from "framer-motion";
import { useEffect, useState } from "react";

export function MatchRing({ value }: { value: number }) {
  const R = 40;
  const C = 2 * Math.PI * R;
  const mv = useMotionValue(0);
  const offset = useTransform(mv, (v) => C - (C * v) / 100);
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const c = animate(mv, value, { duration: 1.2, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setShown(Math.round(v)) });
    return () => c.stop();
  }, [mv, value]);
  return (
    <div className="relative h-28 w-28" role="img" aria-label={`Совпадение ${value}%`}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <defs>
          <linearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#D63D86" />
            <stop offset="1" stopColor="#E85A9B" />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r={R} fill="#fff" stroke="#fff" strokeWidth="12" />
        <circle cx="50" cy="50" r={R} fill="none" stroke="#F6E4EE" strokeWidth="10" />
        <m.circle cx="50" cy="50" r={R} fill="none" stroke="url(#ring)" strokeWidth="10" strokeLinecap="round" strokeDasharray={C} style={{ strokeDashoffset: offset }} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-[26px] font-extrabold text-accent" aria-hidden="true">{shown}%</span>
    </div>
  );
}
