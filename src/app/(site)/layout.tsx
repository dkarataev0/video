import type { Metadata, Viewport } from "next";
import { Nunito } from "next/font/google";
import "../globals.css";
import { Particles } from "@/components/ui/Particles";
import { MotionProvider } from "@/components/ui/MotionProvider";
import { Metrika } from "@/components/Metrika";
import { APP_NAME } from "@/lib/catalog";

const nunito = Nunito({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "600", "700", "800"],
  variable: "--font-nunito",
  display: "swap",
});

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
const description =
  "Онлайн-вопросы и мини-игры для пар. Каждый отвечает со своего телефона — потом вы вместе смотрите, где совпали. Развлекайтесь, укрепляйте связь и узнавайте друг друга.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: `${APP_NAME} — вопросы и игры для пар`, template: `%s · ${APP_NAME}` },
  description,
  applicationName: APP_NAME,
  keywords: ["вопросы для пар", "игры для пар", "игры для двоих онлайн", "вопросы партнёру", "отношения", "свидание"],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    locale: "ru_RU",
    url: SITE,
    siteName: APP_NAME,
    title: `${APP_NAME} — вопросы и игры для пар`,
    description,
  },
  twitter: { card: "summary_large_image", title: `${APP_NAME} — вопросы и игры для пар`, description },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru" className={nunito.variable} data-theme="light">
      <body className="min-h-dvh">
        <Particles />
        <MotionProvider>{children}</MotionProvider>
        <Metrika />
      </body>
    </html>
  );
}
