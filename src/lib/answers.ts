import { FORMAT_BY_KEY, type FormatKey } from "./catalog";

export type AnswerValue =
  | { kind: "option"; value: string }
  | { kind: "text"; text: string }
  | { kind: "media"; mediaId: string };

export function parseAnswer(v: unknown): AnswerValue | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  if (o.kind === "option" && typeof o.value === "string") return { kind: "option", value: o.value };
  if (o.kind === "text" && typeof o.text === "string") return { kind: "text", text: o.text };
  if (o.kind === "media" && typeof o.mediaId === "string") return { kind: "media", mediaId: o.mediaId };
  return null;
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** В «У кого больше шансов?» ответ «Я»/«Партнёр» переводим в конкретного человека. */
function resolveWho(value: string, authorId: string, otherId: string) {
  return value === "Я" ? authorId : value === "Партнёр" ? otherId : value;
}

export function answersMatch(format: FormatKey, a: AnswerValue | null, b: AnswerValue | null, aUser: string, bUser: string) {
  if (!a || !b || !FORMAT_BY_KEY[format].scored) return false;
  if (a.kind === "option" && b.kind === "option") {
    if (format === "WHO_MORE") return resolveWho(a.value, aUser, bUser) === resolveWho(b.value, bUser, aUser);
    return a.value === b.value;
  }
  const ta = a.kind === "text" ? a.text : a.kind === "option" ? a.value : null;
  const tb = b.kind === "text" ? b.text : b.kind === "option" ? b.value : null;
  return ta != null && tb != null && norm(ta) === norm(tb);
}

/** Подпись ответа от лица автора («Я» → имя автора) — для экрана результатов */
export function describeWho(value: string, authorName: string, otherName: string) {
  return value === "Я" ? authorName : value === "Партнёр" ? otherName : value;
}
