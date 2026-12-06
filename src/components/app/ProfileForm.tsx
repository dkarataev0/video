"use client";
import { useRef, useState } from "react";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { useMainButton } from "../tma/BottomButtons";
import { AVATAR_EMOJIS } from "@/lib/catalog";
import { dataUrlToBlob, squareAvatar } from "@/lib/image";
import { api, uploadMedia } from "@/lib/tg/api";
import { haptic, tg } from "@/lib/tg/webapp";

/** Имя и фото. «Сохранить» — нативная MainButton, появляется только при изменениях */
export function ProfileForm({ name: initialName, avatar: initialAvatar, onSaved }: { name: string; avatar: string | null; onSaved: () => Promise<void> }) {
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState(initialAvatar);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const tgPhoto = tg()?.initDataUnsafe.user?.photo_url ?? null;
  const dirty = name.trim() !== initialName || avatar !== initialAvatar;

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      let a = avatar;
      if (a?.startsWith("data:")) a = `media:${await uploadMedia(await dataUrlToBlob(a), "avatar")}`;
      await api("/api/me", { method: "POST", json: { name: name.trim(), ...(a !== initialAvatar && a ? { avatar: a } : {}) } });
      setAvatar(a);
      haptic.success();
      setMsg("Сохранено ✓");
      await onSaved();
    } catch (e) {
      setMsg((e as Error).message || "Ошибка");
    } finally {
      setBusy(false);
    }
  };

  useMainButton(dirty ? { text: "Сохранить", loading: busy, disabled: !name.trim(), onClick: save } : null);

  return (
    <section aria-label="Имя и фото" className="flex flex-col items-center gap-4 rounded-[26px] bg-lavender p-5">
      <Avatar avatar={avatar} name={name} size={104} />
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="sm" variant="white" onClick={() => file.current?.click()}>📷 Загрузить другое</Button>
        <Button size="sm" variant="white" onClick={() => {
          const cur = avatar?.startsWith("emoji:") ? AVATAR_EMOJIS.indexOf(avatar.slice(6)) : -1;
          haptic.select();
          setAvatar(`emoji:${AVATAR_EMOJIS[(cur + 1) % AVATAR_EMOJIS.length]}`);
        }}>Аватар-эмодзи</Button>
        {tgPhoto && avatar !== tgPhoto && <Button size="sm" variant="white" onClick={() => setAvatar(tgPhoto)}>Фото из Telegram</Button>}
        <input ref={file} type="file" accept="image/*" className="hidden" onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) setAvatar(await squareAvatar(f));
        }} />
      </div>
      <label className="w-full">
        <span className="mb-1 block text-sm font-bold text-muted">Имя</span>
        <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="h-12 w-full rounded-full border-2 border-card bg-card px-5 font-extrabold outline-none focus:border-accent/40" />
      </label>
      {msg && <p role="status" className="text-sm font-bold text-accent">{msg}</p>}
    </section>
  );
}
