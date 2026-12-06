"use client";
import { tg } from "./webapp";

const isDevBuild = process.env.NODE_ENV === "development";
let mockPromise: Promise<string> | null = null;

/**
 * initData для заголовка Authorization: tma <initData>.
 * Вне Telegram — только в development: подписанный сервером мок (/api/dev/init-data).
 * Пользователь мока: ?as=2&name=Макс&start=inv_XXX (запоминается в sessionStorage).
 */
export function getInitData(): Promise<string | null> {
  const w = tg();
  if (w) return Promise.resolve(w.initData);
  if (!isDevBuild || typeof window === "undefined") return Promise.resolve(null);
  if (!mockPromise) {
    const url = new URL(window.location.href);
    const saved = JSON.parse(sessionStorage.getItem("tma_mock") || "{}");
    const as = url.searchParams.get("as") || saved.as || "1";
    const name = url.searchParams.get("name") || saved.name || "";
    const start = url.searchParams.get("start") || "";
    sessionStorage.setItem("tma_mock", JSON.stringify({ as, name }));
    const q = new URLSearchParams({ uid: as, ...(name && { name }), ...(start && { start }) });
    mockPromise = fetch(`/api/dev/init-data?${q}`).then((r) => r.json()).then((j) => j.initData as string);
  }
  return mockPromise;
}

/** start_param без обращения к серверу (для роутинга; сервер всё равно проверяет подпись) */
export function isDevMock() {
  return isDevBuild && !tg();
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function api<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const initData = await getInitData();
  const headers = new Headers(init.headers);
  if (initData) headers.set("Authorization", `tma ${initData}`);
  let body = init.body;
  if (init.json !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(init.json);
  }
  const res = await fetch(path, { ...init, headers, body, cache: "no-store" });
  const isJson = res.headers.get("content-type")?.includes("json");
  const data = isJson ? await res.json() : null;
  if (!res.ok) throw new ApiError(data?.error || `Ошибка ${res.status}`, res.status);
  return data as T;
}

export async function apiBlob(path: string): Promise<Blob> {
  const initData = await getInitData();
  const res = await fetch(path, { headers: initData ? { Authorization: `tma ${initData}` } : {} });
  if (!res.ok) throw new ApiError("media", res.status);
  return res.blob();
}

export async function uploadMedia(blob: Blob, purpose: "avatar" | "answer"): Promise<string> {
  const fd = new FormData();
  fd.append("file", blob, purpose === "avatar" ? "avatar.jpg" : "answer");
  fd.append("purpose", purpose);
  const r = await api<{ id: string }>("/api/media", { method: "POST", body: fd });
  return r.id;
}
