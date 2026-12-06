import { readFile } from "node:fs/promises";
import { join } from "node:path";

export async function ogFonts() {
  const dir = join(process.cwd(), "node_modules/@fontsource/nunito/files");
  const [cyr, lat] = await Promise.all([
    readFile(join(dir, "nunito-cyrillic-800-normal.woff")),
    readFile(join(dir, "nunito-latin-800-normal.woff")),
  ]);
  return [
    { name: "Nunito", data: lat, weight: 800 as const, style: "normal" as const },
    { name: "Nunito", data: cyr, weight: 800 as const, style: "normal" as const },
  ];
}

export const HEART_PATH =
  "M16 28.2c-.5 0-1-.2-1.4-.5C8.4 22.6 3 18.2 3 11.9 3 8 6 5 9.8 5c2.5 0 4.6 1.3 6.2 3.4C17.6 6.3 19.7 5 22.2 5 26 5 29 8 29 11.9c0 6.3-5.4 10.7-11.6 15.8-.4.3-.9.5-1.4.5z";
