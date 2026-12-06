"use client";
// Тонкая типизированная обёртка над window.Telegram.WebApp (скрипт telegram-web-app.js в <head>).

type BottomButton = {
  setParams(p: { text?: string; color?: string; text_color?: string; is_active?: boolean; is_visible?: boolean; has_shine_effect?: boolean; position?: "left" | "right" | "top" | "bottom" }): BottomButton;
  onClick(cb: () => void): BottomButton;
  offClick(cb: () => void): BottomButton;
  showProgress(leaveActive?: boolean): BottomButton;
  hideProgress(): BottomButton;
  show(): BottomButton;
  hide(): BottomButton;
};

export type PopupButton = { id?: string; type?: "default" | "ok" | "close" | "cancel" | "destructive"; text?: string };
type Inset = { top: number; bottom: number; left: number; right: number };

export type WebApp = {
  initData: string;
  initDataUnsafe: { user?: { id: number; first_name: string; photo_url?: string; allows_write_to_pm?: boolean }; start_param?: string };
  version: string;
  platform: string;
  colorScheme: "light" | "dark";
  themeParams: Record<string, string>;
  isExpanded: boolean;
  viewportStableHeight: number;
  safeAreaInset?: Inset;
  contentSafeAreaInset?: Inset;
  isVersionAtLeast(v: string): boolean;
  ready(): void;
  expand(): void;
  close(): void;
  disableVerticalSwipes?(): void;
  enableVerticalSwipes?(): void;
  setHeaderColor(c: string): void;
  setBackgroundColor(c: string): void;
  setBottomBarColor?(c: string): void;
  enableClosingConfirmation(): void;
  disableClosingConfirmation(): void;
  onEvent(e: string, cb: (...a: unknown[]) => void): void;
  offEvent(e: string, cb: (...a: unknown[]) => void): void;
  openLink(url: string, o?: { try_instant_view?: boolean }): void;
  openTelegramLink(url: string): void;
  openInvoice(url: string, cb?: (status: "paid" | "cancelled" | "failed" | "pending") => void): void;
  shareMessage?(id: string, cb?: (sent: boolean) => void): void;
  requestWriteAccess?(cb?: (granted: boolean) => void): void;
  showPopup(p: { title?: string; message: string; buttons?: PopupButton[] }, cb?: (id: string) => void): void;
  showConfirm(message: string, cb?: (ok: boolean) => void): void;
  showAlert(message: string, cb?: () => void): void;
  MainButton: BottomButton;
  SecondaryButton?: BottomButton;
  BackButton: { show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void };
  HapticFeedback: {
    impactOccurred(s: "light" | "medium" | "heavy" | "rigid" | "soft"): void;
    notificationOccurred(t: "error" | "success" | "warning"): void;
    selectionChanged(): void;
  };
  CloudStorage: {
    setItem(k: string, v: string, cb?: (err: string | null, ok?: boolean) => void): void;
    getItem(k: string, cb: (err: string | null, v?: string) => void): void;
    removeItem(k: string, cb?: (err: string | null, ok?: boolean) => void): void;
  };
};

declare global {
  interface Window { Telegram?: { WebApp?: WebApp } }
}

/** WebApp, только если приложение реально открыто в Telegram (initData не пустая) */
export function tg(): WebApp | null {
  if (typeof window === "undefined") return null;
  const w = window.Telegram?.WebApp;
  return w && w.initData ? w : null;
}

const atLeast = (v: string) => !!tg()?.isVersionAtLeast(v);

export const haptic = {
  light: () => tg()?.HapticFeedback.impactOccurred("light"),
  success: () => tg()?.HapticFeedback.notificationOccurred("success"),
  error: () => tg()?.HapticFeedback.notificationOccurred("error"),
  select: () => tg()?.HapticFeedback.selectionChanged(),
};

/** Внешние ссылки — openLink, t.me — openTelegramLink */
export function openUrl(url: string) {
  const w = tg();
  const isTme = /^https:\/\/t\.me\//.test(url);
  if (w) return isTme ? w.openTelegramLink(url) : w.openLink(url);
  window.open(url, "_blank", "noopener");
}

export function confirmDialog(message: string): Promise<boolean> {
  const w = tg();
  if (w) return new Promise((res) => w.showConfirm(message, (ok) => res(!!ok)));
  return Promise.resolve(window.confirm(message));
}

export function popup(p: { title?: string; message: string; buttons?: PopupButton[] }): Promise<string> {
  const w = tg();
  if (w) return new Promise((res) => w.showPopup(p, (id) => res(id)));
  const destructive = p.buttons?.find((b) => b.type === "destructive" || b.type === "ok" || b.type === "default");
  return Promise.resolve(window.confirm(`${p.title ? p.title + "\n\n" : ""}${p.message}`) ? destructive?.id ?? "ok" : "cancel");
}

export function alertDialog(message: string): Promise<void> {
  const w = tg();
  if (w) return new Promise((res) => w.showAlert(message, () => res()));
  window.alert(message);
  return Promise.resolve();
}

export function openInvoice(url: string): Promise<"paid" | "cancelled" | "failed" | "pending"> {
  const w = tg();
  if (!w) return Promise.resolve("failed");
  return new Promise((res) => w.openInvoice(url, (s) => res(s)));
}

export function shareMessage(id: string): Promise<boolean> {
  const w = tg();
  if (!w?.shareMessage || !atLeast("8.0")) return Promise.resolve(false);
  return new Promise((res) => w.shareMessage!(id, (sent) => res(!!sent)));
}

export function canShareMessage() {
  return !!tg()?.shareMessage && atLeast("8.0");
}

export function requestWriteAccess(): Promise<boolean> {
  const w = tg();
  if (!w?.requestWriteAccess || !atLeast("6.9")) return Promise.resolve(false);
  return new Promise((res) => w.requestWriteAccess!((ok) => res(!!ok)));
}

export function setClosingConfirmation(on: boolean) {
  const w = tg();
  if (!w) return;
  if (on) w.enableClosingConfirmation();
  else w.disableClosingConfirmation();
}

/** CloudStorage (синхронизируется между устройствами), вне Telegram — localStorage */
export const cloud = {
  get(key: string): Promise<string | null> {
    const w = tg();
    if (w?.CloudStorage && atLeast("6.9")) return new Promise((res) => w.CloudStorage.getItem(key, (err, v) => res(err ? null : v || null)));
    return Promise.resolve(localStorage.getItem(key));
  },
  set(key: string, value: string): Promise<void> {
    const w = tg();
    if (w?.CloudStorage && atLeast("6.9")) return new Promise((res) => w.CloudStorage.setItem(key, value.slice(0, 4096), () => res()));
    localStorage.setItem(key, value);
    return Promise.resolve();
  },
  remove(key: string): Promise<void> {
    const w = tg();
    if (w?.CloudStorage && atLeast("6.9")) return new Promise((res) => w.CloudStorage.removeItem(key, () => res()));
    localStorage.removeItem(key);
    return Promise.resolve();
  },
};

export const BOT_USERNAME = process.env.NEXT_PUBLIC_BOT_USERNAME || "";
export const APP_SHORT_NAME = process.env.NEXT_PUBLIC_APP_SHORT_NAME || "";
export function miniAppUrl(start?: string) {
  const base = `https://t.me/${BOT_USERNAME || "bot"}/${APP_SHORT_NAME || "app"}`;
  return start ? `${base}?startapp=${encodeURIComponent(start)}` : base;
}
