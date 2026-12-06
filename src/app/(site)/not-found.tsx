import { ButtonLink } from "@/components/ui/Button";
import { Emoji } from "@/components/ui/Emoji";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-6 text-center">
      <Emoji name="monkey" size={96} />
      <h1 className="text-[28px] font-extrabold">Такой страницы нет</h1>
      <p className="text-muted">Возможно, ссылка устарела.</p>
      <ButtonLink href="/" className="mt-4">На главную</ButtonLink>
    </main>
  );
}
