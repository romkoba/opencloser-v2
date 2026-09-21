/**
 * src/features/voice/lib/advisor/playbook.ts
 *
 * Structured question bank per stage. This is the "if you don't know what
 * to say, say one of THESE" fallback — every question is either a SPIN
 * template or a MEDDPICC discovery prompt, none are marketing fluff.
 *
 * Rep can override the whole bank by dropping a `knowledge/playbooks/<productId>.json`
 */

import type { SalesStage, AdvisorAction } from "./types";

export interface PlaybookEntry {
  headline_uk: string;
  headline_en: string;
  script_uk: string;
  script_en: string;
  framework: string;
}

/**
 * Default playbook. Language-neutral keys; the picker chooses uk / en text.
 * Ordered by "safest to ask first".
 */
export const DEFAULT_PLAYBOOK: Record<SalesStage, PlaybookEntry[]> = {
  opening: [
    {
      headline_uk: "Відкрий рамку часу і мети",
      headline_en: "Frame time and purpose",
      script_uk:
        "Дякую що знайшли час. У нас з вами 20 хвилин — я хочу поставити кілька запитань, зрозуміти чи ми взагалі фіт, і якщо так — домовитись про наступний крок. Ок?",
      script_en:
        "Thanks for making time. We have 20 minutes — I'd like to ask a few questions, understand if we're a fit, and if so agree on a next step. Sound good?",
      framework: "Sandler upfront contract",
    },
  ],
  discovery: [
    {
      headline_uk: "SPIN: Situation",
      headline_en: "SPIN: Situation",
      script_uk: "Як зараз побудований процес X у вас? Хто ним володіє, з якими інструментами?",
      script_en: "How is the X process set up today? Who owns it, with which tools?",
      framework: "SPIN — Situation",
    },
    {
      headline_uk: "SPIN: Problem",
      headline_en: "SPIN: Problem",
      script_uk: "Що в цьому процесі зараз не працює так, як хотілося б?",
      script_en: "What in that process isn't working the way you'd want?",
      framework: "SPIN — Problem",
    },
  ],
  diagnosis: [
    {
      headline_uk: "SPIN: Implication",
      headline_en: "SPIN: Implication",
      script_uk: "Скільки годин / грошей це коштує команді на місяць? Що з цього не можна відкладати?",
      script_en: "How many hours / dollars does that cost the team per month? What can't wait?",
      framework: "SPIN — Implication",
    },
    {
      headline_uk: "MEDDPICC: Metrics",
      headline_en: "MEDDPICC: Metrics",
      script_uk: "Якби ми виміряли успіх через 90 днів — яке одне число має змінитися?",
      script_en: "If we measured success in 90 days — what single number has to move?",
      framework: "MEDDPICC — Metrics",
    },
  ],
  vision: [
    {
      headline_uk: "SPIN: Need-Payoff",
      headline_en: "SPIN: Need-Payoff",
      script_uk: "Якщо ми повернемо вам ці Х годин на тиждень — на що ви їх спрямуєте?",
      script_en: "If we give you those X hours a week back — where would they go?",
      framework: "SPIN — Need-Payoff",
    },
    {
      headline_uk: "Challenger reframe",
      headline_en: "Challenger reframe",
      script_uk:
        "Більшість команд, з якими ми працюємо, спочатку думали що проблема в інструменті. Виявилось — це процес. Що ви думаєте?",
      script_en:
        "Most teams we work with initially thought the problem was the tool. Turned out to be the process. What do you think?",
      framework: "Challenger — reframe",
    },
  ],
  proposal: [
    {
      headline_uk: "Anchor + option",
      headline_en: "Anchor + option",
      script_uk:
        "Типова інвестиція для команд вашого розміру — {price}. Є два варіанти скоупу: light і full. Який резонує?",
      script_en:
        "Typical investment for teams your size is {price}. Two scope options: light and full. Which resonates?",
      framework: "Anchor + option (Challenger)",
    },
  ],
  objection: [
    {
      headline_uk: "Acknowledge + isolate",
      headline_en: "Acknowledge + isolate",
      script_uk:
        "Зрозуміло. Окрім цього — щось ще заважає рухатись далі, чи це єдиний блокер?",
      script_en:
        "Understood. Beyond this — is anything else holding you back, or is this the only blocker?",
      framework: "Sandler — isolate objection",
    },
  ],
  close: [
    {
      headline_uk: "Assumptive close",
      headline_en: "Assumptive close",
      script_uk:
        "Виглядає, що це фіт. Пропоную наступний крок: {next_step}. Вам зручно {date}?",
      script_en:
        "Looks like a fit. Next step: {next_step}. Does {date} work for you?",
      framework: "Assumptive close",
    },
  ],
};

export function playbookAction(
  stage: SalesStage,
  language: "uk" | "en",
  variant = 0,
): AdvisorAction | null {
  const bank = DEFAULT_PLAYBOOK[stage];
  if (!bank || bank.length === 0) return null;
  const entry = bank[variant % bank.length];
  return {
    kind: "ask_question",
    headline: language === "uk" ? entry.headline_uk : entry.headline_en,
    rationale:
      language === "uk"
        ? `Стадія «${stage}» — рекомендоване питання за фреймворком ${entry.framework}.`
        : `Stage "${stage}" — recommended question per ${entry.framework}.`,
    script: language === "uk" ? entry.script_uk : entry.script_en,
    framework: entry.framework,
    confidence: 0.6,
    urgency: 0.4,
  };
}
