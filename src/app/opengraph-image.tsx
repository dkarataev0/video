import { ImageResponse } from "next/og";
import { APP_NAME } from "@/lib/catalog";
import { HEART_PATH, ogFonts } from "@/lib/og";

export const alt = `${APP_NAME} — вопросы и игры для пар`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const DOTS = [
  [80, 90, 28, "#A9D3FF"], [1080, 120, 40, "#8EC5FF"], [180, 520, 22, "#6FB1F7"], [1020, 500, 30, "#A9D3FF"],
  [600, 60, 14, "#8EC5FF"], [340, 260, 12, "#A9D3FF"], [900, 330, 16, "#6FB1F7"],
] as const;

const CARDS = [
  ["#EEE8FF", "Какой я?"], ["#FFE3EF", "Это или то?"], ["#FFE7D9", "Рисовать"], ["#DDF5EA", "Я никогда не"],
] as const;

export default async function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#fff", fontFamily: "Nunito", position: "relative" }}>
        {DOTS.map(([x, y, s, c], i) => (
          <div key={i} style={{ position: "absolute", left: x, top: y, width: s, height: s, borderRadius: 999, background: c, opacity: 0.5 }} />
        ))}
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <svg width="72" height="72" viewBox="0 0 32 32"><path d={HEART_PATH} fill="#D63D86" /></svg>
          <div style={{ fontSize: 56, color: "#2D2A32" }}>{APP_NAME}</div>
        </div>
        <div style={{ display: "flex", marginTop: 24, fontSize: 84, color: "#2D2A32", letterSpacing: -2 }}>
          Вопросы и игры&nbsp;<span style={{ color: "#D63D86" }}>для пар</span>
        </div>
        <div style={{ display: "flex", gap: 18, marginTop: 44 }}>
          {CARDS.map(([bg, t]) => (
            <div key={t} style={{ display: "flex", padding: "18px 28px", borderRadius: 28, background: bg, fontSize: 30, color: "#2D2A32" }}>{t}</div>
          ))}
        </div>
        <div style={{ display: "flex", marginTop: 40, padding: "16px 40px", borderRadius: 999, background: "linear-gradient(135deg,#D63D86,#E85A9B)", color: "#fff", fontSize: 32 }}>
          Начать бесплатно
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
