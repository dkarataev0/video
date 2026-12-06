"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { tg } from "@/lib/tg/webapp";
import { useTelegram } from "./TelegramProvider";

/**
 * Нативные MainButton / SecondaryButton Telegram. Вне Telegram (разработка, браузер) —
 * такая же панель внизу экрана из HTML, чтобы сценарии работали одинаково.
 */
export type ButtonConfig = { text: string; onClick: () => void; disabled?: boolean; loading?: boolean; shine?: boolean };
type Slot = "main" | "secondary";

const ACCENT = "#D63D86";
const ACCENT_DISABLED = "#E7A3C3";

const state: Record<Slot, ButtonConfig | null> = { main: null, secondary: null };
const listeners = new Set<() => void>();
let snapshot = { ...state };
const emit = () => {
  snapshot = { ...state };
  listeners.forEach((l) => l());
};

function useButton(slot: Slot, cfg: ButtonConfig | null) {
  const clickRef = useRef<() => void>(() => {});
  useEffect(() => {
    clickRef.current = cfg?.onClick ?? (() => {});
  });

  const visible = !!cfg;
  const text = cfg?.text ?? "";
  const disabled = !!cfg?.disabled;
  const loading = !!cfg?.loading;
  const shine = !!cfg?.shine;

  // Регистрация + нативная кнопка
  useEffect(() => {
    const w = tg();
    const btn = slot === "main" ? w?.MainButton : w?.SecondaryButton;
    const handler = () => clickRef.current();
    if (!visible) return;
    state[slot] = { text, disabled, loading, shine, onClick: handler };
    emit();
    if (btn) btn.onClick(handler);
    return () => {
      if (btn) {
        btn.offClick(handler);
        btn.hideProgress();
        btn.setParams({ is_visible: false });
      }
      state[slot] = null;
      emit();
    };
  }, [slot, visible, text, disabled, loading, shine]);

  // Параметры нативной кнопки
  useEffect(() => {
    const w = tg();
    const btn = slot === "main" ? w?.MainButton : w?.SecondaryButton;
    if (!btn || !visible) return;
    const secondary = slot === "secondary";
    btn.setParams({
      text,
      color: secondary ? (w!.colorScheme === "dark" ? "#2F2B35" : "#F3F0F6") : disabled ? ACCENT_DISABLED : ACCENT,
      text_color: secondary ? (w!.colorScheme === "dark" ? "#F3EEF6" : "#2D2A32") : "#FFFFFF",
      is_active: !disabled && !loading,
      is_visible: true,
      has_shine_effect: shine,
      ...(secondary && { position: "bottom" as const }),
    });
    if (loading) btn.showProgress(false);
    else btn.hideProgress();
  }, [slot, visible, text, disabled, loading, shine]);
}

export const useMainButton = (cfg: ButtonConfig | null) => useButton("main", cfg);
export const useSecondaryButton = (cfg: ButtonConfig | null) => useButton("secondary", cfg);

/** HTML-замена нативных кнопок вне Telegram */
export function BottomButtonsFallback() {
  const { native } = useTelegram();
  const s = useSyncExternalStore(
    (l) => (listeners.add(l), () => listeners.delete(l)),
    () => snapshot,
    () => snapshot,
  );
  if (native || (!s.main && !s.secondary)) return null;
  return (
    <>
      <div aria-hidden="true" style={{ height: s.secondary ? 148 : 92 }} />
      <div className="fixed inset-x-0 bottom-0 z-40 bg-bg/95 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 shadow-[0_-8px_24px_rgba(0,0,0,0.06)] backdrop-blur">
        <div className="mx-auto flex max-w-[560px] flex-col gap-2">
          {s.main && (
            <button
              type="button"
              data-main-button
              disabled={s.main.disabled || s.main.loading}
              onClick={s.main.onClick}
              className="flex h-12 items-center justify-center rounded-xl bg-accent text-[15px] font-extrabold text-white disabled:bg-[#E7A3C3]"
            >
              {s.main.loading ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" /> : s.main.text}
            </button>
          )}
          {s.secondary && (
            <button type="button" data-secondary-button disabled={s.secondary.disabled} onClick={s.secondary.onClick} className="h-12 rounded-xl bg-soft text-[15px] font-extrabold text-ink">
              {s.secondary.text}
            </button>
          )}
        </div>
      </div>
    </>
  );
}
