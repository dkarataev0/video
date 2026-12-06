import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Индикатор мешает нижним кнопкам Mini App; ошибки всё равно показываются
  devIndicators: false,
  // Имена переменных из ТЗ (BOT_USERNAME, APP_SHORT_NAME) пробрасываем в клиент
  env: {
    NEXT_PUBLIC_BOT_USERNAME: (process.env.BOT_USERNAME || "").replace(/^@/, ""),
    NEXT_PUBLIC_APP_SHORT_NAME: process.env.APP_SHORT_NAME || "",
    NEXT_PUBLIC_PREMIUM_PRICE_STARS: process.env.PREMIUM_PRICE_STARS || "199",
  },
  images: {
    formats: ["image/avif", "image/webp"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/emoji/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
