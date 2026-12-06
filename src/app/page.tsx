import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { Faq, type FaqItem } from "@/components/landing/Faq";
import { StarterPreview } from "@/components/landing/StarterPreview";
import { FormatCarousel } from "@/components/FormatCarousel";
import { AuthButtons } from "@/components/AuthButtons";
import { Reveal } from "@/components/ui/Reveal";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Emoji } from "@/components/ui/Emoji";
import { APP_NAME, PLANS, PREMIUM_GAMES_COUNT } from "@/lib/catalog";

const FAQ: FaqItem[] = [
  {
    q: "Это бесплатно?",
    a: `Да, начать можно бесплатно: вход, приглашение партнёра и стартовый набор игр открыты всем. Premium открывает все ${PREMIUM_GAMES_COUNT} игр и все темы — от ${PLANS["1m"].price} ₽ в месяц, причём одной подписки хватает на двоих.`,
  },
  {
    q: "Что такое категория?",
    a: "Категория — это тема, вокруг которой собраны игры: отношения, деньги, путешествия, семья, хобби, 18+ и другие. На старте вы выбираете интересные темы, и мы показываем подходящие игры первыми. Внутри каждой темы есть разные форматы: «Это или то?», «Я никогда не», рисование, ответы фотографией и т. д.",
  },
  {
    q: "Сколько вопросов и игр?",
    a: `Больше 3000 вопросов и ${PREMIUM_GAMES_COUNT} мини-игр в 10 форматах и 11 темах. Мы регулярно добавляем новые — так что темы для разговора не закончатся.`,
  },
  {
    q: "Есть автопродление?",
    a: "Нет. Premium оплачивается разово на 1 или 3 месяца через ЮKassa, мы не сохраняем карту и ничего не списываем повторно. Когда срок закончится, вы сами решите, продлевать ли доступ.",
  },
  {
    q: "Приватность?",
    a: "Ваши ответы, рисунки и фото видите только вы и ваш партнёр — ни другие пользователи, ни публичные профили. Мы не продаём данные и не показываем рекламу. Если вы отвяжете партнёра, ответы этой пары удалятся. Подробнее — в политике конфиденциальности.",
  },
];

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      name: APP_NAME,
      applicationCategory: "LifestyleApplication",
      operatingSystem: "Web",
      inLanguage: "ru",
      offers: { "@type": "Offer", price: "0", priceCurrency: "RUB" },
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ],
};

export default function LandingPage() {
  return (
    <>
      <Header />
      <main id="main">
        {/* Hero */}
        <section className="relative mx-auto flex max-w-2xl flex-col items-center px-5 pb-8 pt-10 text-center md:pt-16">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 hidden sm:block">
            <Emoji name="smilehearts" size={64} className="absolute -left-6 top-24 animate-float" priority />
            <Emoji name="sparkling" size={52} className="absolute -right-4 top-40 animate-float [animation-delay:-8s]" priority />
          </div>
          <div className="animate-rise">
            <Badge>
              <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" /> Онлайн · для двоих
            </Badge>
          </div>
          <div className="animate-rise" style={{ animationDelay: "0.05s" }}>
            <h1 className="h1 mt-5">
              Вопросы и игры <span className="text-accent-gradient">для пар</span>
            </h1>
          </div>
          <div className="animate-rise" style={{ animationDelay: "0.1s" }}>
            <p className="mx-auto mt-4 max-w-md text-[17px] leading-relaxed text-muted">
              Развлекайтесь вместе, укрепляйте связь и узнавайте друг друга лучше. Каждый отвечает со своего телефона — а потом вы смотрите, где совпали.
            </p>
          </div>
          <div className="mt-7 flex animate-rise flex-col items-center" style={{ animationDelay: "0.15s" }}>
            <ButtonLink href="/onboarding" size="lg" className="min-w-[260px]">
              Начать бесплатно
            </ButtonLink>
            <p className="mt-3 text-[13px] font-semibold text-muted">3000+ вопросов и игр</p>
          </div>
        </section>

        {/* Карусель форматов */}
        <section aria-labelledby="formats-title" className="overflow-x-clip px-5 pb-6 pt-4">
          <h2 id="formats-title" className="sr-only">Форматы мини-игр</h2>
          <div className="animate-rise" style={{ animationDelay: "0.2s" }}>
            <FormatCarousel />
          </div>
        </section>

        {/* Как работает */}
        <section aria-labelledby="how-title" className="mx-auto max-w-5xl px-5 pt-16">
          <Reveal className="text-center">
            <Badge>3 простых шага</Badge>
            <h2 id="how-title" className="h2 mt-3">Как это работает</h2>
          </Reveal>
          <ol className="mt-8 grid gap-4 md:grid-cols-3">
            <Reveal as="li" className="flex flex-col rounded-[28px] bg-lavender p-6">
              <StepHead n={1} title="Войдите" emoji="key" text="Быстро, без паролей — через аккаунт, который у вас уже есть." />
              <div className="mt-auto pt-5">
                <AuthButtons returnTo="/onboarding" compact />
              </div>
            </Reveal>
            <Reveal as="li" delay={0.08} className="flex flex-col rounded-[28px] bg-pink p-6">
              <StepHead n={2} title="Пригласите партнёра" emoji="letter" text="Отправьте ссылку в любой мессенджер — партнёр присоединится в один тап." />
              <div className="relative mt-auto flex flex-col items-center pt-5">
                <div className="mb-4 flex items-center -space-x-3" aria-hidden="true">
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-[var(--shadow-soft)]"><Emoji name="fox" size={38} /></span>
                  <span className="z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-[var(--shadow-soft)]"><Emoji name="heart" size={22} /></span>
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white shadow-[var(--shadow-soft)]"><Emoji name="bear" size={38} /></span>
                </div>
                <ButtonLink href="/onboarding?step=invite" className="w-full">Пригласить</ButtonLink>
              </div>
            </Reveal>
            <Reveal as="li" delay={0.16} className="flex flex-col rounded-[28px] bg-peach p-6">
              <StepHead n={3} title="Пройдите стартер" emoji="sparkles" text="Ответьте на первые вопросы и посмотрите, где ваши ответы совпали." />
              <div className="mt-auto pt-5">
                <StarterPreview />
              </div>
            </Reveal>
          </ol>
          <Reveal className="mt-8 flex justify-center">
            <ButtonLink href="/onboarding" size="lg" className="min-w-[260px]">Начать сейчас</ButtonLink>
          </Reveal>
        </section>

        {/* FAQ */}
        <section aria-labelledby="faq-title" className="mx-auto max-w-2xl px-5 pt-20">
          <Reveal className="text-center">
            <h2 id="faq-title" className="h2">Частые вопросы</h2>
          </Reveal>
          <Reveal className="mt-8">
            <Faq items={FAQ} />
          </Reveal>
        </section>
      </main>
      <Footer />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </>
  );
}

function StepHead({ n, title, text, emoji }: { n: number; title: string; text: string; emoji: string }) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="rounded-full bg-white/80 px-3 py-1 text-[13px] font-extrabold text-accent">Шаг {n}</span>
        <Emoji name={emoji} size={44} />
      </div>
      <h3 className="mt-3 text-[22px] font-extrabold">{title}</h3>
      <p className="mt-1 text-[15px] leading-snug text-muted">{text}</p>
    </div>
  );
}
