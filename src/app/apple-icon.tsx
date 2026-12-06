import { ImageResponse } from "next/og";
import { HEART_PATH } from "@/lib/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#FFE3EF" }}>
        <svg width="120" height="120" viewBox="0 0 32 32"><path d={HEART_PATH} fill="#D63D86" /></svg>
      </div>
    ),
    size,
  );
}
