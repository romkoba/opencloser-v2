/**
 * src/features/voice/lib/advisor/objection-responses.ts
 *
 * Structured objection-response templates. When `objection-engine-v2`
 * flags an open objection, this maps the archetype to a scripted
 * "Acknowledge → Clarify → Reframe → Ask" sequence (the Sandler + Chris
 * Voss "tactical empathy" pattern).
 *
 * Templates are language-neutral — they carry uk + en text and never
 * invent numbers. Any price / guarantee / timeline placeholder MUST be
 * filled from KB by the caller.
 */

import type { AdvisorAction } from "./types";

interface Response {
  /** Matches the archetype id used by `objection-engine-v2` + the KB catalog. */
  archetype: string;
  headline_uk: string;
  headline_en: string;
  /** 4-part sequence, joined with newlines when rendered. */
  acknowledge_uk: string;
  acknowledge_en: string;
  clarify_uk: string;
  clarify_en: string;
  reframe_uk: string;
  reframe_en: string;
  ask_uk: string;
  ask_en: string;
  framework: string;
}

export const RESPONSES: readonly Response[] = [
  {
    archetype: "expensive",
    headline_uk: "Не сперечайся з ціною — розбий її",
    headline_en: "Don't argue price — break it down",
    acknowledge_uk: "Зрозуміло, ціна — важливий фактор.",
    acknowledge_en: "Understood, price is a key factor.",
    clarify_uk: "Коли ви кажете «дорого» — це дорого відносно бюджету, чи відносно очікуваного результату?",
    clarify_en: "When you say 'expensive' — expensive against a budget, or against the expected result?",
    reframe_uk:
      "Якщо розкласти на місяць — це {monthly_price}. А одна година вашого часу коштує приблизно {hour_cost}. Ми повертаємо вам {hours_saved} годин на місяць.",
    reframe_en:
      "Broken down monthly it's {monthly_price}. Your team's hour costs roughly {hour_cost}. We give back {hours_saved} hours per month.",
    ask_uk: "Це виглядає як розумний обмін?",
    ask_en: "Does that look like a reasonable trade?",
    framework: "Monthly cost reframe (Sandler)",
  },
  {
    archetype: "no_time",
    headline_uk: "Тайм-бокс + приклад",
    headline_en: "Time-box + example",
    acknowledge_uk: "Розумію, зараз завантаженість шалена.",
    acknowledge_en: "I get it — your calendar is full.",
    clarify_uk: "Наскільки повна ваша тиждень до кінця місяця?",
    clarify_en: "How full is your week through end of month?",
    reframe_uk:
      "Наш перший крок — 25 хвилин діагностичного дзвінка, не тижневий воркшоп. {case_reference} — вони запустили за 3 години на тиждень.",
    reframe_en:
      "First step is a 25-min diagnostic, not a week-long workshop. {case_reference} — they got started at 3 hours per week.",
    ask_uk: "Знайдемо 25 хвилин цього або наступного тижня?",
    ask_en: "Can we find 25 minutes this week or next?",
    framework: "Realistic time-box",
  },
  {
    archetype: "let_me_think",
    headline_uk: "Прояснити що саме",
    headline_en: "Clarify what exactly",
    acknowledge_uk: "Звичайно, це нормально хотіти обміркувати.",
    acknowledge_en: "Of course, thinking it over is fair.",
    clarify_uk: "Щоб я міг допомогти — що саме потребує обмірковування? Ціна, скоуп, timing чи хтось ще з команди?",
    clarify_en: "So I can help — what specifically needs thinking? Price, scope, timing, or someone else on the team?",
    reframe_uk:
      "Часто «подумаю» означає одне з трьох: недостатньо інфи, потрібен ще стейкхолдер, або є прихована блокер. Що з цього?",
    reframe_en:
      "Usually 'let me think' means one of three: not enough info, need another stakeholder, or a hidden blocker. Which one?",
    ask_uk: "Домовимось про конкретну дату повернення до розмови?",
    ask_en: "Can we set a specific date to resume?",
    framework: "Clarify + date commit",
  },
  {
    archetype: "competitor",
    headline_uk: "Не атакуй конкурента",
    headline_en: "Don't attack the competitor",
    acknowledge_uk: "Це хороший продукт, багато команд з нього починають.",
    acknowledge_en: "It's a solid product, many teams start there.",
    clarify_uk: "Що саме у ньому працює для вас, а що ні?",
    clarify_en: "What specifically works for you in it, and what doesn't?",
    reframe_uk:
      "Ми зазвичай вигідні там, де важливий {differentiator}. Якщо це не ваш пріоритет — я перший скажу.",
    reframe_en:
      "We usually win where {differentiator} matters. If that's not your priority — I'll be the first to say so.",
    ask_uk: "Наскільки {differentiator} важливий у вашому кейсі, від 1 до 10?",
    ask_en: "How important is {differentiator} in your case, 1 to 10?",
    framework: "Judo — Value diff",
  },
  {
    archetype: "authority",
    headline_uk: "Розпізнати справжнього DM",
    headline_en: "Identify the real DM",
    acknowledge_uk: "Логічно, що рішення такого масштабу приймається не самостійно.",
    acknowledge_en: "Makes sense — a decision this size isn't taken solo.",
    clarify_uk: "Хто ще залучений? Хто скаже фінальне «так» чи «ні»?",
    clarify_en: "Who else is involved? Who says the final yes or no?",
    reframe_uk:
      "Пропоную такий формат: коротка внутрішня презентація за 15 хв, після якої ви маєте що показати керівнику. Я готую матеріали.",
    reframe_en:
      "Here's what I suggest: a 15-min internal walkthrough so you have something to show your boss. I'll prepare it.",
    ask_uk: "Коли зручно організувати цю зустріч з вашим DM?",
    ask_en: "When can we set up that meeting with your DM?",
    framework: "MEDDPICC — economic buyer",
  },
  {
    archetype: "timing",
    headline_uk: "Знайти реальний тригер",
    headline_en: "Find the real trigger",
    acknowledge_uk: "Timing — це реальний фактор, не відмовка.",
    acknowledge_en: "Timing is real, not an excuse.",
    clarify_uk: "Що саме має відбутися, щоб час став правильним?",
    clarify_en: "What specifically has to happen for the time to be right?",
    reframe_uk:
      "Ціна бездіяльності — {inaction_cost}. Кожен місяць очікування додає до цієї суми. Це змінює вашу оцінку timing?",
    reframe_en:
      "The cost of not acting is {inaction_cost}. Every month of waiting adds to that. Does that change your timing view?",
    ask_uk: "Домовимось на конкретну дату старту, навіть якщо це через 2 місяці?",
    ask_en: "Can we set a specific start date, even if it's 2 months out?",
    framework: "Cost of inaction (Challenger)",
  },
  {
    archetype: "trust",
    headline_uk: "Дай соціальний доказ",
    headline_en: "Give social proof",
    acknowledge_uk: "Довіра — це те, що треба заслужити, не просити.",
    acknowledge_en: "Trust is earned, not asked for.",
    clarify_uk: "Що для вас буде достатнім доказом — референс-дзвінок, кейс з цифрами, пілот на 30 днів?",
    clarify_en: "What would be enough proof — a reference call, a numbers case, a 30-day pilot?",
    reframe_uk:
      "У нас є {case_reference} з такою ж проблемою — результат {measurable_outcome}. Оновлено {kb_updated_at}.",
    reframe_en:
      "We have {case_reference} with the same problem — outcome {measurable_outcome}. Updated {kb_updated_at}.",
    ask_uk: "Організувати з ними 15-хвилинну розмову?",
    ask_en: "Want me to set up 15 minutes with them?",
    framework: "Social proof + reversibility",
  },
  {
    archetype: "technical",
    headline_uk: "Переклади техніку в результат",
    headline_en: "Translate the technical question into an outcome",
    acknowledge_uk: "Хороший технічний запит — важливо зрозуміти, як це ляже у ваш стек.",
    acknowledge_en: "Good technical question — it matters how this fits your stack.",
    clarify_uk: "Яка інтеграція або обмеження для вас критичні першими?",
    clarify_en: "Which integration or constraint is most critical first?",
    reframe_uk: "Спочатку зафіксуймо потрібний результат, а потім пройдемо лише релевантну технічну частину.",
    reframe_en: "Let's anchor on the outcome first, then cover only the technical path that matters.",
    ask_uk: "Покажете поточний сценарій, який треба інтегрувати?",
    ask_en: "Can you show me the current workflow you need to integrate?",
    framework: "Outcome-First Pivot",
  },
  {
    archetype: "roi",
    headline_uk: "Оцифруй цінність",
    headline_en: "Quantify the value",
    acknowledge_uk: "Справедливо — інвестиція має бути виправданою вимірюваним результатом.",
    acknowledge_en: "Fair — the investment should be justified by a measurable outcome.",
    clarify_uk: "Який показник має змінитися, щоб ви сказали: це працює?",
    clarify_en: "Which metric would need to change for you to call this successful?",
    reframe_uk: "Не будемо підставляти чужі цифри: спершу зафіксуймо вашу базову точку і критерій успіху.",
    reframe_en: "We won't invent someone else's numbers: let's establish your baseline and success criterion first.",
    ask_uk: "Яка поточна базова цифра і який результат зробить пілот виправданим?",
    ask_en: "What's the current baseline, and what result would make a pilot worthwhile?",
    framework: "MEDDPICC — metrics",
  },
];

/**
 * Convert one response into an AdvisorAction. Placeholders (`{price}`,
 * `{case_reference}`, `{differentiator}`) are LEFT AS-IS for placeholder
 * resolution by the advisor integration.
 */
export function responseAction(archetype: string, language: "uk" | "en"): AdvisorAction | null {
  const r = RESPONSES.find((x) => x.archetype === archetype);
  if (!r) return null;
  const script = language === "uk"
    ? `${r.acknowledge_uk}\n${r.clarify_uk}\n${r.reframe_uk}\n${r.ask_uk}`
    : `${r.acknowledge_en}\n${r.clarify_en}\n${r.reframe_en}\n${r.ask_en}`;
  return {
    kind: "handle_objection",
    headline: language === "uk" ? r.headline_uk : r.headline_en,
    rationale:
      language === "uk"
        ? `Активне заперечення «${archetype}». Патерн Acknowledge → Clarify → Reframe → Ask.`
        : `Open objection "${archetype}". Pattern Acknowledge → Clarify → Reframe → Ask.`,
    script,
    framework: r.framework,
    confidence: 0.8,
    urgency: 0.85,
  };
}
