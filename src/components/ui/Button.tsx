import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

type Variant = "primary" | "soft" | "ghost" | "white";
type Size = "md" | "lg" | "sm";

const base =
  "inline-flex select-none items-center justify-center gap-2 rounded-full font-extrabold transition-[transform,box-shadow,opacity,background-color] duration-200 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45";
const variants: Record<Variant, string> = {
  primary: "bg-accent-gradient text-white shadow-[var(--shadow-accent)] hover:shadow-[0_14px_30px_rgba(214,61,134,.36)] hover:-translate-y-0.5",
  soft: "bg-[#F3F0F6] text-ink hover:bg-[#ECE7F1]",
  ghost: "bg-transparent text-muted hover:text-ink",
  white: "bg-white text-ink shadow-[var(--shadow-soft)] hover:-translate-y-0.5",
};
const sizes: Record<Size, string> = {
  sm: "h-10 px-5 text-sm",
  md: "h-12 px-6 text-base",
  lg: "h-14 px-8 text-lg",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra = "") {
  return `${base} ${variants[variant]} ${sizes[size]} ${extra}`;
}

export function Button({
  variant = "primary", size = "md", className = "", ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass(variant, size, className)} {...props} />;
}

export function ButtonLink({
  variant = "primary", size = "md", className = "", children, ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size; children: ReactNode }) {
  return (
    <Link className={buttonClass(variant, size, className)} {...props}>
      {children}
    </Link>
  );
}
