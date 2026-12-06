// Копирует нужные 3D-эмодзи (Microsoft Fluent Emoji 3D, MIT) из пакета @lobehub/fluent-emoji-3d
// Нужен sharp: npm i -D sharp. Использование: node scripts/copy-emoji.mjs <путь к распакованному пакету>/assets
import sharp from "sharp";
import fs from "node:fs";
import path from "node:path";

const src = process.argv[2];
const out = path.resolve("public/emoji");
const map = {
  heart: "❤️", hearts: "💞", sparkling: "💖", fire: "🔥", pepper: "🌶️", scale: "⚖️", money: "💰",
  wave: "👋", plane: "✈️", house: "🏡", palette: "🎨", briefcase: "💼", herb: "🌿", pizza: "🍕",
  dice: "🎲", mirror: "🪞", pencil: "✏️", thinking: "🤔", thumbsup: "👍", monkey: "🙈",
  hearteyes: "😍", speech: "💬", camera: "📸", ring: "💍", lock: "🔒", letter: "💌", key: "🔑",
  smilehearts: "🥰", smile: "😊", party: "🎉", sparkles: "✨", crown: "👑", bell: "🔔", gift: "🎁",
  handshake: "🤝", cat: "🐱", fox: "🦊", bear: "🐻", panda: "🐼", rabbit: "🐰", frog: "🐸",
  blossom: "🌸", wine: "🍷", coffee: "☕", globe: "🌍", star: "🌟", calendar: "📅", moon: "🌙",
  link: "🔗", shield: "🛡️", hourglass: "⏳", check: "✅", wink: "😉", cool: "😎", love: "💕",
  seedling: "🌱", books: "📚", tada: "🎊", pray: "🙏", eyes: "👀", rocket: "🚀", door: "🚪",
};
const cps = (s) => [...s].map((c) => c.codePointAt(0).toString(16).padStart(4, "0"));
for (const [name, ch] of Object.entries(map)) {
  const full = cps(ch).join("-");
  const noVs = cps(ch).filter((c) => c !== "fe0f").join("-");
  const cands = [full, noVs, `${noVs}-fe0f`].map((f) => path.join(src, f + ".webp"));
  const file = cands.find((f) => fs.existsSync(f));
  if (!file) { console.warn("missing", name, ch, full); continue; }
  await sharp(file).resize(160, 160, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 82, alphaQuality: 90 }).toFile(path.join(out, name + ".webp"));
}
console.log("done", fs.readdirSync(out).length);
