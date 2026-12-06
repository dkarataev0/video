import type { ReactNode } from "react";

export function Badge({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full bg-badge px-3 py-1 text-[13px] font-extrabold text-accent ${className}`}>
      {children}
    </span>
  );
}
