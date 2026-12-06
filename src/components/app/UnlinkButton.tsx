"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "../ui/Button";

export function UnlinkButton() {
  const router = useRouter();
  const ref = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button size="sm" variant="white" onClick={() => ref.current?.showModal()}>Отвязать</Button>
      <dialog ref={ref} aria-labelledby="unlink-title" className="m-auto w-[min(92vw,400px)] rounded-[28px] p-6 backdrop:bg-ink/30 backdrop:backdrop-blur-sm">
        <h2 id="unlink-title" className="text-[22px] font-extrabold">Отвязать партнёра?</h2>
        <p className="mt-2 text-[15px] text-muted">Все ответы, рисунки и фото этой пары будут удалены без возможности восстановления. У каждого из вас появится новая ссылка-приглашение.</p>
        <div className="mt-6 flex flex-col gap-2">
          <Button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await fetch("/api/couple/unlink", { method: "POST" });
              ref.current?.close();
              router.push("/app");
              router.refresh();
            }}
          >
            {busy ? "Отвязываем…" : "Да, отвязать"}
          </Button>
          <Button variant="soft" onClick={() => ref.current?.close()}>Отмена</Button>
        </div>
      </dialog>
    </>
  );
}
