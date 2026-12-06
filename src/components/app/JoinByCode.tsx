"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "../ui/Button";

export function JoinByCode() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
    <form
      className="mt-3 flex gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setErr(null);
        const r = await fetch("/api/couple/join", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
        const j = await r.json();
        setBusy(false);
        if (!r.ok) return setErr(j.error);
        router.push("/app");
        router.refresh();
      }}
    >
      <label htmlFor="code" className="sr-only">Код приглашения</label>
      <input
        id="code"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
        maxLength={8}
        placeholder="КОД"
        className="h-12 min-w-0 flex-1 rounded-full border-2 border-white bg-white px-5 text-center font-mono text-lg font-extrabold tracking-[0.25em] outline-none focus:border-accent/50"
      />
      <Button type="submit" disabled={code.length < 4 || busy}>Войти в пару</Button>
    </form>
    {err && <p role="alert" className="mt-2 text-sm font-bold text-accent">{err}</p>}
    </>
  );
}
