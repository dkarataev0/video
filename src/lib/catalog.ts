// Справочник форматов, тем и пастельной палитры. Используется и на сервере, и в клиенте.

export const APP_NAME = "вдвоём";
export const APP_TAGLINE = "Вопросы и мини-игры для пар: отвечайте каждый со своего телефона и смотрите, где совпали.";

export type Pastel = "lavender" | "pink" | "peach" | "mint" | "sky" | "lemon";

export const PASTELS: Record<Pastel, { bg: string; ink: string; soft: string }> = {
  lavender: { bg: "#EEE8FF", ink: "#6B4FD8", soft: "#F6F2FF" },
  pink: { bg: "#FFE3EF", ink: "#D63D86", soft: "#FFF1F7" },
  peach: { bg: "#FFE7D9", ink: "#D9692E", soft: "#FFF3EB" },
  mint: { bg: "#DDF5EA", ink: "#2E9A6A", soft: "#EEFAF4" },
  sky: { bg: "#E2F0FF", ink: "#3A7BD5", soft: "#F0F7FF" },
  lemon: { bg: "#FFF4CF", ink: "#B48A0B", soft: "#FFFAE7" },
};

export type FormatKey =
  | "WHO_MORE"
  | "WHAT_AM_I"
  | "DRAW"
  | "THIS_OR_THAT"
  | "AGREE"
  | "NEVER"
  | "PREFER"
  | "DEEP_TALK"
  | "PHOTO"
  | "DISCUSS";

export type InputKind = "options" | "text" | "draw" | "photo";

export type FormatMeta = {
  key: FormatKey;
  title: string;
  /** подпись типа на карточке игры */
  label: string;
  short: string;
  color: Pastel;
  /** главный 3D-эмодзи и два «спутника» для иллюстрации */
  emoji: string;
  extras: [string, string];
  input: InputKind;
  /** участвует ли в проценте совпадений */
  scored: boolean;
  /** можно ли дать «Свой ответ» */
  custom: boolean;
  trend?: boolean;
};

export const FORMATS: FormatMeta[] = [
  { key: "WHO_MORE", title: "У кого больше шансов?", label: "КТО ИЗ НАС?", short: "Решите, кто из вас скорее проспит, расплачется на фильме или станет звездой.", color: "sky", emoji: "dice", extras: ["eyes", "sparkles"], input: "options", scored: true, custom: false },
  { key: "WHAT_AM_I", title: "Какой я?", label: "КАКОЙ Я?", short: "Опишите себя — и узнайте, насколько вы похожи.", color: "lavender", emoji: "mirror", extras: ["sparkling", "wink"], input: "options", scored: true, custom: true, trend: true },
  { key: "DRAW", title: "Рисовать", label: "РИСОВАТЬ", short: "Нарисуйте ответ пальцем — шедевры не обязательны.", color: "peach", emoji: "palette", extras: ["pencil", "star"], input: "draw", scored: false, custom: false },
  { key: "THIS_OR_THAT", title: "Это или то?", label: "ЭТО ИЛИ ТО?", short: "Кофе или чай, горы или море — быстрый выбор из двух.", color: "mint", emoji: "thinking", extras: ["coffee", "globe"], input: "options", scored: true, custom: false },
  { key: "AGREE", title: "Согласен / Не согласен", label: "СОГЛАСЕН?", short: "Смелые утверждения про любовь, деньги и быт.", color: "pink", emoji: "thumbsup", extras: ["scale", "speech"], input: "options", scored: true, custom: false },
  { key: "NEVER", title: "Я никогда не", label: "Я НИКОГДА НЕ", short: "Признания, о которых вы, возможно, ещё не знали.", color: "lemon", emoji: "monkey", extras: ["fire", "eyes"], input: "options", scored: true, custom: false },
  { key: "PREFER", title: "Что тебе больше нравится?", label: "ЧТО БОЛЬШЕ НРАВИТСЯ?", short: "Вкусы, привычки и маленькие радости каждого.", color: "pink", emoji: "hearteyes", extras: ["blossom", "gift"], input: "options", scored: true, custom: true },
  { key: "DEEP_TALK", title: "Глубокие беседы", label: "ГЛУБОКИЕ БЕСЕДЫ", short: "Вопросы, после которых хочется говорить до утра.", color: "lavender", emoji: "moon", extras: ["speech", "sparkles"], input: "text", scored: false, custom: false },
  { key: "PHOTO", title: "Ответь с помощью фотографии", label: "ОТВЕТЬ ФОТО", short: "Вместо слов — снимок с камеры или из галереи.", color: "sky", emoji: "camera", extras: ["star", "smile"], input: "photo", scored: false, custom: false },
  { key: "DISCUSS", title: "Обсуди перед…", label: "ОБСУДИ ПЕРЕД…", short: "Важные темы перед переездом, свадьбой или отпуском.", color: "mint", emoji: "ring", extras: ["house", "calendar"], input: "options", scored: true, custom: false },
];

export const FORMAT_BY_KEY = Object.fromEntries(FORMATS.map((f) => [f.key, f])) as Record<FormatKey, FormatMeta>;

export type CategoryMeta = { slug: string; title: string; emoji: string; color: Pastel; isAdult?: boolean };

export const CATEGORIES: CategoryMeta[] = [
  { slug: "relationships", title: "Отношения", emoji: "hearts", color: "pink" },
  { slug: "adult", title: "18+", emoji: "fire", color: "peach", isAdult: true },
  { slug: "values", title: "Моральные ценности", emoji: "scale", color: "lavender" },
  { slug: "money", title: "Деньги и финансы", emoji: "money", color: "mint" },
  { slug: "get-to-know", title: "Познакомьтесь друг с другом", emoji: "wave", color: "lemon" },
  { slug: "travel", title: "Путешествия", emoji: "plane", color: "sky" },
  { slug: "family", title: "Семья", emoji: "house", color: "peach" },
  { slug: "hobby", title: "Хобби", emoji: "palette", color: "lavender" },
  { slug: "work", title: "Школа и работа", emoji: "briefcase", color: "sky" },
  { slug: "lifestyle", title: "Образ жизни", emoji: "herb", color: "mint" },
  { slug: "food", title: "Еда", emoji: "pizza", color: "pink" },
];

export const AVATAR_EMOJIS = ["smile", "fox", "cat", "bear", "panda", "rabbit", "frog", "cool", "smilehearts", "blossom"];

export const PLANS = {
  "1m": { id: "1m", months: 1, price: 299, title: "1 месяц", note: "Попробовать всё" },
  "3m": { id: "3m", months: 3, price: 699, title: "3 месяца", note: "Выгоднее на 22%" },
} as const;
export type PlanId = keyof typeof PLANS;

export const PREMIUM_GAMES_COUNT = "250+";
