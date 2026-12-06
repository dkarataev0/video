"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "../ui/Button";

export function JoinButton({ code }: { code: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  return (
    <div className="flex w-full flex-col gap-2">
      <Button
        size="lg"
        className="w-full"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr(null);
          const r = await fetch("/api/couple/join", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
          const j = await r.json();
          if (!r.ok) { setErr(j.error); setBusy(false); return; }
          router.push("/app");
          router.refresh();
        }}
      >
        {busy ? "Соединяем…" : "Принять приглашение"}
      </Button>
      {err && <p role="alert" className="text-sm font-bold text-accent">{err}</p>}
    </div>
  );
}
