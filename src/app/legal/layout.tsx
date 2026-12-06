import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";

export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header />
      <main className="mx-auto max-w-2xl px-5 pt-6">
        <article className="rounded-[28px] bg-white/90 p-6 leading-relaxed shadow-[var(--shadow-soft)] ring-1 ring-line sm:p-8 [&_h1]:text-[30px] [&_h1]:font-extrabold [&_h1]:leading-tight [&_h2]:mt-8 [&_h2]:text-[20px] [&_h2]:font-extrabold [&_li]:mt-1 [&_ol]:mt-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:mt-3 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5 text-[15px]">
          {children}
        </article>
      </main>
      <Footer />
    </>
  );
}
