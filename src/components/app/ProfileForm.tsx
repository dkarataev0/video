"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { AVATAR_EMOJIS } from "@/lib/catalog";
import { dataUrlToBlob, squareAvatar, uploadMedia } from "@/lib/image";

export function ProfileForm({ name: initialName, avatar: initialAvatar }: { name: string; avatar: string | null }) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState(initialAvatar);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const dirty = name.trim() !== initialName || avatar !== initialAvatar;

  const save = async () => {
    setBusy(true);
    setMsg(null);
    try {
      let a = avatar;
      if (a?.startsWith("data:")) a = `media:${await uploadMedia(await dataUrlToBlob(a), "avatar")}`;
      const r = await fetch("/api/me", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), ...(a !== initialAvatar && a && !a.startsWith("https://") ? { avatar: a } : {}) }),
      });
      if (!r.ok) throw new Error((await r.json()).error);
      setAvatar(a);
      setMsg("Сохранено ✓");
      router.refresh();
    } catch (e) {
      setMsg((e as Error).message || "Ошибка");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label="Имя и фото" className="flex flex-col items-center gap-4 rounded-[26px] bg-lavender p-5">
      <Avatar avatar={avatar} name={name} size={104} />
      <div className="flex gap-2">
        <Button size="sm" variant="white" onClick={() => {
          const cur = avatar?.startsWith("emoji:") ? AVATAR_EMOJIS.indexOf(avatar.slice(6)) : -1;
          setAvatar(`emoji:${AVATAR_EMOJIS[(cur + 1) % AVATAR_EMOJIS.length]}`);
        }}>Другой аватар</Button>
        <Button size="sm" variant="white" onClick={() => file.current?.click()}>Загрузить фото</Button>
        <input ref={file} type="file" accept="image/*" className="hidden" onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) setAvatar(await squareAvatar(f));
        }} />
      </div>
      <label className="w-full">
        <span className="mb-1 block text-sm font-bold text-muted">Имя</span>
        <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className="h-12 w-full rounded-full border-2 border-white bg-white px-5 font-extrabold outline-none focus:border-accent/40" />
      </label>
      <Button className="w-full" disabled={!dirty || !name.trim() || busy} onClick={save}>{busy ? "Сохраняем…" : "Сохранить"}</Button>
      {msg && <p role="status" className="text-sm font-bold text-accent">{msg}</p>}
    </section>
  );
}
