/* Заполнение базы: 11 тем, 28 игр во всех 10 форматах. Запуск: npm run db:seed */
import { PrismaClient, type GameFormat } from "@prisma/client";
import { CATEGORIES } from "../src/lib/catalog";

const prisma = new PrismaClient();

type Q = string | [string, string[]];
type SeedGame = {
  slug: string;
  title: string;
  description: string;
  format: GameFormat;
  category: string;
  free?: boolean;
  trending?: boolean;
  questions: Q[];
};

const WHO = ["Я", "Партнёр"];
const AGREE = ["Согласен", "Не согласен"];
const NEVER = ["Было", "Не было"];
const DISCUSS = ["Уже обсудили", "Важно обсудить", "Не так важно"];

const GAMES: SeedGame[] = [
  // ── Стартер (бесплатно) ──
  {
    slug: "starter-intimacy", title: "Стартер: про нас", format: "PREFER", category: "relationships", free: true,
    description: "Пять тёплых вопросов, чтобы начать.",
    questions: [
      ["Близость для тебя — это…", ["Эмоциональная открытость", "Физическое доверие", "Совместное время", "Забота в мелочах"]],
      ["Идеальный вечер вдвоём — это…", ["Кино под пледом", "Ужин в ресторане", "Прогулка по городу", "Настолки и смех"]],
      ["Как ты чаще показываешь любовь?", ["Словами", "Прикосновениями", "Подарками", "Делами", "Временем вместе"]],
      ["Что тебя больше всего радует в партнёре?", ["Чувство юмора", "Доброта", "Ум", "Надёжность"]],
      ["Лучший способ помириться после ссоры?", ["Поговорить сразу", "Обняться", "Взять паузу", "Написать сообщение"]],
    ],
  },
  {
    slug: "who-more-classic", title: "Кто из нас скорее…", format: "WHO_MORE", category: "get-to-know", free: true,
    description: "Классика для разогрева.",
    questions: ["…проспит будильник?", "…заблудится в новом городе?", "…первым скажет «прости»?", "…съест последний кусок пиццы?", "…расплачется на фильме?", "…забудет годовщину?", "…станет знаменитым?"].map((t) => [`У кого больше шансов ${t}`, WHO] as Q),
  },
  {
    slug: "what-am-i-love", title: "Какой я в отношениях?", format: "WHAT_AM_I", category: "relationships", free: true, trending: true,
    description: "Опишите себя — и посмотрите, насколько вы похожи.",
    questions: [
      ["В ссоре я…", ["Вспыхиваю и быстро отхожу", "Молчу и обижаюсь", "Ищу компромисс", "Ухожу подумать"]],
      ["Когда я устал(а), мне нужно…", ["Тишина", "Объятия", "Вкусная еда", "Поговорить"]],
      ["Мой язык любви — это…", ["Слова поддержки", "Прикосновения", "Подарки", "Помощь делом", "Время вместе"]],
      ["В отпуске я…", ["Планирую каждый день", "Плыву по течению", "Лежу у моря", "Ищу приключения"]],
      ["Утром я…", ["Жаворонок", "Сова", "Зомби до кофе"]],
    ],
  },
  {
    slug: "draw-us", title: "Рисуем нас", format: "DRAW", category: "relationships", free: true,
    description: "Нарисуйте пальцем — потом сравните шедевры.",
    questions: ["Нарисуй наше первое свидание", "Нарисуй партнёра в виде животного", "Нарисуй наш дом мечты", "Нарисуй, какими ты видишь нас через 10 лет"],
  },
  {
    slug: "this-or-that-home", title: "Это или то: быт", format: "THIS_OR_THAT", category: "lifestyle", free: true,
    description: "Быстрый выбор — быстрые выводы.",
    questions: [["Кофе", "Чай"], ["Горы", "Море"], ["Утро", "Вечер"], ["Кошки", "Собаки"], ["Дома", "Вечеринка"], ["Сериал", "Фильм"], ["Звонок", "Сообщение"], ["Сладкое", "Солёное"]]
      .map(([a, b]) => [`${a} или ${b.toLowerCase()}?`, [a, b]] as Q),
  },
  {
    slug: "deep-us", title: "Глубокие беседы: о нас", format: "DEEP_TALK", category: "relationships", free: true,
    description: "Ответьте текстом — честно и не спеша.",
    questions: ["Когда ты впервые понял(а), что влюбляешься?", "Чего ты боишься в наших отношениях?", "За что ты благодарен(на) мне сегодня?", "Какую традицию ты хочешь, чтобы у нас появилась?"],
  },
  {
    slug: "photo-my-day", title: "Ответь фото: мой день", format: "PHOTO", category: "lifestyle", free: true,
    description: "Покажите, а не рассказывайте.",
    questions: ["Покажи, что сейчас перед тобой", "Твоя любимая вещь дома", "Фото, которое тебя смешит", "Вид из твоего окна"],
  },
  {
    slug: "agree-love", title: "Согласен или нет: любовь", format: "AGREE", category: "relationships", free: true,
    description: "Смелые утверждения про чувства.",
    questions: ["Ревность — признак любви", "Партнёр должен знать все мои пароли", "Друзья партнёра должны стать моими друзьями", "Отпуск иногда можно проводить раздельно", "Говорить «люблю» нужно каждый день", "Бывших лучше не обсуждать"].map((t) => [t, AGREE] as Q),
  },

  // ── Premium ──
  {
    slug: "what-am-i-money", title: "Какой я с деньгами?", format: "WHAT_AM_I", category: "money",
    description: "Транжира, копилка или инвестор?",
    questions: [
      ["С зарплатой я…", ["Сразу откладываю", "Трачу на радости", "Распределяю по конвертам", "Не слежу"]],
      ["Крупная покупка для меня — это…", ["Долго выбираю", "Покупаю импульсивно", "Советуюсь с партнёром"]],
      ["Мой финансовый стиль…", ["Копилка", "Транжира", "Инвестор", "Плыву по течению"]],
      ["Подарки я выбираю…", ["Практичные", "Эмоциональные", "Дорогие", "Сделанные своими руками"]],
    ],
  },
  {
    slug: "agree-money", title: "Согласен или нет: деньги", format: "AGREE", category: "money",
    description: "Бюджет, кредиты и общие траты.",
    questions: ["Общий бюджет лучше раздельного", "Крупные покупки нужно обсуждать вдвоём", "Брать кредит на отпуск — нормально", "Тот, кто зарабатывает больше, платит больше", "Сбережения важнее удовольствий"].map((t) => [t, AGREE] as Q),
  },
  {
    slug: "agree-values", title: "Согласен или нет: ценности", format: "AGREE", category: "values",
    description: "Где проходят ваши границы.",
    questions: ["Ложь во спасение допустима", "Прощать измену можно", "Карьера важнее хобби", "Нужно всегда говорить правду, даже если больно", "Родители должны знать о наших ссорах"].map((t) => [t, AGREE] as Q),
  },
  {
    slug: "prefer-values", title: "Что важнее для тебя?", format: "PREFER", category: "values",
    description: "Приоритеты без компромиссов.",
    questions: [
      ["Что важнее в партнёре?", ["Честность", "Верность", "Поддержка", "Свобода"]],
      ["Хорошая жизнь — это…", ["Стабильность", "Приключения", "Семья", "Самореализация"]],
      ["Что сложнее простить?", ["Ложь", "Равнодушие", "Грубость", "Нарушенное обещание"]],
    ],
  },
  {
    slug: "never-classic", title: "Я никогда не…", format: "NEVER", category: "get-to-know",
    description: "Признания, о которых вы, возможно, не знали.",
    questions: ["…врал(а) о своём возрасте", "…прыгал(а) с парашютом", "…пел(а) в караоке на публику", "…уходил(а) из ресторана, не заплатив", "…влюблялся(ась) с первого взгляда", "…ночевал(а) в аэропорту"].map((t) => [`Я никогда не ${t.slice(1)}`, NEVER] as Q),
  },
  {
    slug: "never-adult", title: "Я никогда не… 18+", format: "NEVER", category: "adult", trending: true,
    description: "Только для взрослых и только для вас двоих.",
    questions: ["целовался(ась) на первом свидании", "отправлял(а) откровенные фото", "делал(а) эротический массаж", "пробовал(а) ролевые игры", "занимался(ась) любовью на природе", "фантазировал(а) о ком-то из знаменитостей"].map((t) => [`Я никогда не ${t}`, NEVER] as Q),
  },
  {
    slug: "prefer-adult", title: "Что заводит больше? 18+", format: "PREFER", category: "adult",
    description: "Откровенно о желаниях.",
    questions: [
      ["Что заводит больше?", ["Нежность", "Страсть", "Игра", "Неожиданность"]],
      ["Лучшее время для близости", ["Утро", "День", "Вечер", "Ночь"]],
      ["Самый сексуальный комплимент — про…", ["Внешность", "Голос", "Ум", "Запах"]],
      ["Что хочется попробовать?", ["Новое место", "Новую роль", "Новый темп", "Пока ничего"]],
    ],
  },
  {
    slug: "who-more-adult", title: "Кто из нас… 18+", format: "WHO_MORE", category: "adult",
    description: "Пикантные «кто скорее».",
    questions: ["…первым начнёт флиртовать?", "…предложит что-то новое?", "…покраснеет от комплимента?", "…отправит дерзкое сообщение днём?"].map((t) => [`У кого больше шансов ${t}`, WHO] as Q),
  },
  {
    slug: "prefer-hobby", title: "Что тебе больше нравится: хобби", format: "PREFER", category: "hobby",
    description: "Найдите общее занятие.",
    questions: [
      ["Идеальные выходные — это…", ["Спорт", "Творчество", "Игры", "Ничего не делать"]],
      ["Хочу научиться…", ["Готовить", "Танцевать", "Играть на инструменте", "Рисовать"]],
      ["Что смотрим?", ["Комедии", "Триллеры", "Документалки", "Аниме"]],
      ["Совместное хобби мечты", ["Походы", "Настолки", "Йога", "Кулинарные курсы"]],
    ],
  },
  {
    slug: "this-or-that-food", title: "Это или то: еда", format: "THIS_OR_THAT", category: "food",
    description: "Гастрономическая совместимость.",
    questions: [["Пицца", "Суши"], ["Завтрак", "Ужин"], ["Острое", "Сладкое"], ["Готовить", "Заказывать"], ["Ресторан", "Стритфуд"], ["Вино", "Коктейль"]]
      .map(([a, b]) => [`${a} или ${b.toLowerCase()}?`, [a, b]] as Q),
  },
  {
    slug: "this-or-that-travel", title: "Это или то: путешествия", format: "THIS_OR_THAT", category: "travel",
    description: "Куда и как вы поедете вместе.",
    questions: [["Самолёт", "Поезд"], ["Отель", "Палатка"], ["Город", "Природа"], ["План", "Спонтанность"], ["Жара", "Снег"]]
      .map(([a, b]) => [`${a} или ${b.toLowerCase()}?`, [a, b]] as Q),
  },
  {
    slug: "what-am-i-travel", title: "Какой я в путешествии?", format: "WHAT_AM_I", category: "travel",
    description: "Штурман, фотограф или любитель пляжа?",
    questions: [
      ["В поездке я…", ["Штурман", "Фотограф", "Казначей", "Пассажир"]],
      ["Чемодан я собираю…", ["За неделю", "В последний момент", "По списку"]],
      ["Сувенир для меня — это…", ["Магнит", "Еда", "Фото", "Ничего не нужно"]],
    ],
  },
  {
    slug: "draw-travel", title: "Рисуем путешествие", format: "DRAW", category: "travel",
    description: "Нарисуйте место, куда хотите вместе.",
    questions: ["Нарисуй место, куда мы поедем следующим", "Нарисуй наш идеальный пляж", "Нарисуй самое смешное, что случилось с нами в поездке"],
  },
  {
    slug: "photo-food", title: "Ответь фото: еда", format: "PHOTO", category: "food",
    description: "Покажите, что у вас на тарелке.",
    questions: ["Покажи свой обед", "Твой любимый продукт в холодильнике", "Блюдо, которое ты приготовишь мне"],
  },
  {
    slug: "deep-family", title: "Глубокие беседы: семья", format: "DEEP_TALK", category: "family",
    description: "О детстве, родителях и будущем.",
    questions: ["Какое у тебя самое тёплое воспоминание из детства?", "Что ты хочешь взять из своей семьи в нашу?", "Чего ты точно не хочешь повторять?", "Какой ты видишь нашу семью через 5 лет?"],
  },
  {
    slug: "deep-work", title: "Глубокие беседы: мечты и работа", format: "DEEP_TALK", category: "work",
    description: "Кем вы хотите стать — вместе и порознь.",
    questions: ["Кем ты мечтал(а) стать в детстве?", "Что тебя по-настоящему вдохновляет в работе?", "Если бы деньги не были важны, чем бы ты занимался(ась)?"],
  },
  {
    slug: "who-more-work", title: "Кто из нас… на работе", format: "WHO_MORE", category: "work",
    description: "Карьерные «кто скорее».",
    questions: ["…станет начальником?", "…уволится ради мечты?", "…опоздает на встречу?", "…откроет свой бизнес?"].map((t) => [`У кого больше шансов ${t}`, WHO] as Q),
  },
  {
    slug: "discuss-moving", title: "Обсуди перед переездом", format: "DISCUSS", category: "family",
    description: "Чтобы съехаться без сюрпризов.",
    questions: ["Как делим домашние дела", "Можно ли звать гостей без предупреждения", "Заводим ли питомца", "Как делим аренду и счета", "Нужно ли каждому личное пространство"].map((t) => [t, DISCUSS] as Q),
  },
  {
    slug: "discuss-wedding", title: "Обсуди перед свадьбой", format: "DISCUSS", category: "relationships", trending: true,
    description: "Главные разговоры до «да».",
    questions: ["Хотим ли мы детей и когда", "Где будем жить", "Брачный договор", "Фамилия после свадьбы", "Какую свадьбу хотим", "Религия и традиции"].map((t) => [t, DISCUSS] as Q),
  },
  {
    slug: "discuss-vacation", title: "Обсуди перед отпуском", format: "DISCUSS", category: "travel",
    description: "Бюджет, маршрут и ожидания.",
    questions: ["Бюджет поездки", "Активный отдых или пляж", "Время порознь в отпуске", "Кто бронирует билеты и жильё"].map((t) => [t, DISCUSS] as Q),
  },
];

async function main() {
  for (const [i, c] of CATEGORIES.entries()) {
    await prisma.category.upsert({
      where: { slug: c.slug },
      update: { title: c.title, emoji: c.emoji, color: c.color, isAdult: !!c.isAdult, order: i },
      create: { slug: c.slug, title: c.title, emoji: c.emoji, color: c.color, isAdult: !!c.isAdult, order: i },
    });
  }
  const cats = Object.fromEntries((await prisma.category.findMany()).map((c) => [c.slug, c.id]));

  for (const [i, g] of GAMES.entries()) {
    const data = {
      title: g.title,
      description: g.description,
      format: g.format,
      categoryId: cats[g.category],
      isFree: !!g.free,
      isTrending: !!g.trending,
      order: i,
    };
    const game = await prisma.game.upsert({ where: { slug: g.slug }, update: data, create: { slug: g.slug, ...data } });
    // Вопросы пересоздаём только если игра ещё без ответов — чтобы не потерять ответы пар
    const answered = await prisma.answer.count({ where: { question: { gameId: game.id } } });
    if (answered > 0) continue;
    await prisma.question.deleteMany({ where: { gameId: game.id } });
    await prisma.question.createMany({
      data: g.questions.map((q, order) =>
        typeof q === "string" ? { gameId: game.id, order, text: q, options: [] } : { gameId: game.id, order, text: q[0], options: q[1] },
      ),
    });
  }
  const [games, questions] = await Promise.all([prisma.game.count(), prisma.question.count()]);
  console.log(`Seed: ${CATEGORIES.length} тем, ${games} игр, ${questions} вопросов`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
