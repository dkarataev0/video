"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, ButtonLink } from "../ui/Button";
import { Emoji } from "../ui/Emoji";

export function AgeGate() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="age-title" className="flex flex-col items-center pt-10 text-center">
      <Emoji name="fire" size={96} priority />
      <h1 id="age-title" className="mt-4 text-[28px] font-extrabold">Вам есть 18 лет?</h1>
      <p className="mt-2 max-w-sm text-muted">
        В этой категории откровенные вопросы для взрослых. Подтвердите возраст, чтобы продолжить — мы спросим один раз.
      </p>
      <div className="mt-8 flex w-full max-w-sm flex-col gap-2.5">
        <Button
          size="lg"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            await fetch("/api/age-confirm", { method: "POST" });
            router.refresh();
          }}
        >
          Да, мне есть 18
        </Button>
        <ButtonLink href="/app" variant="soft" size="lg">Нет, вернуться</ButtonLink>
      </div>
    </div>
  );
}
