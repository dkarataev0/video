import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Nunito } from "next/font/google";
import "../globals.css";
import { Particles } from "@/components/ui/Particles";
import { MotionProvider } from "@/components/ui/MotionProvider";
import { Metrika } from "@/components/Metrika";
import { TelegramProvider, FallbackBack } from "@/components/tma/TelegramProvider";
import { BottomButtonsFallback } from "@/components/tma/BottomButtons";
import { APP_NAME } from "@/lib/catalog";

const nunito = Nunito({ subsets: ["latin", "cyrillic"], weight: ["400", "600", "700", "800"], variable: "--font-nunito", display: "swap" });

export const metadata: Metadata = {
  title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#ffffff",
};

/** Корневой layout Mini App: telegram-web-app.js грузится раньше остальных скриптов */
export default function TmaLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={nunito.variable} suppressHydrationWarning>
      <head>
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
      </head>
      <body className="overscroll-none">
        <Particles />
        <TelegramProvider>
          <MotionProvider>
            <div className="tma-screen mx-auto flex w-full max-w-[560px] flex-col px-4">
              <FallbackBack />
              {children}
            </div>
            <BottomButtonsFallback />
          </MotionProvider>
        </TelegramProvider>
        <Metrika />
      </body>
    </html>
  );
}
