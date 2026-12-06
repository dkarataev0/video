import type { MetadataRoute } from "next";
import { APP_NAME, APP_TAGLINE } from "@/lib/catalog";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${APP_NAME} — вопросы и игры для пар`,
    short_name: APP_NAME,
    description: APP_TAGLINE,
    start_url: "/app",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#D63D86",
    lang: "ru",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
