import type { ReactNode } from "react";
import { buttonClass } from "../ui/Button";

const BOT = (process.env.NEXT_PUBLIC_BOT_USERNAME || "").replace(/^@/, "");
const APP = process.env.NEXT_PUBLIC_APP_SHORT_NAME || "";
export const TELEGRAM_APP_URL = `https://t.me/${BOT || "bot"}/${APP || "app"}`;

/** Ссылка t.me/<BOT>/<APP> — открывает Mini App в Telegram */
export function OpenInTelegramButton({ children, size = "md", className = "", startParam }: { children: ReactNode; size?: "md" | "lg"; className?: string; startParam?: string }) {
  const href = startParam ? `${TELEGRAM_APP_URL}?startapp=${encodeURIComponent(startParam)}` : TELEGRAM_APP_URL;
  return (
    <a href={href} className={buttonClass("primary", size, className)} rel="noopener">
      {children}
    </a>
  );
}
