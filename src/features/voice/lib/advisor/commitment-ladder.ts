/**
 * src/features/voice/lib/advisor/commitment-ladder.ts
 *
 * Sandler-style micro-commitment ladder. Every real close is preceded
 * by a chain of small "yes"es — this module tells the rep which
 * micro-commitment is safe to ask for RIGHT NOW given the qualification
 * score and open objections.
 *
 * Trying to force a close two rungs above the ladder position is the
 * single most common WarRoom failure mode.
 */

import type { AdvisorAction, QualificationScore, SalesStage } from "./types";

export interface CommitmentRung {
  level: number;         // 1..7; higher = closer to signed deal
  name: string;
  ask_uk: string;
  ask_en: string;
  /** Minimum MEDDPICC index required to ask for this rung without spooking the buyer. */
  min_qualification: number;
}

export const LADDER: readonly CommitmentRung[] = [
  {
    level: 1,
    name: "attention",
    ask_uk: "Чи можу я поставити ще одне запитання про ваш процес?",
    ask_en: "May I ask one more question about your current process?",
    min_qualification: 0,
  },
  {
    level: 2,
    name: "problem_acknowledged",
    ask_uk: "Тобто ви погоджуєтесь, що {pain} для вас реальна проблема?",
    ask_en: "So you'd agree that {pain} is a real problem for you?",
    min_qualification: 0.15,
  },
  {
    level: 3,
    name: "solution_worth_exploring",
    ask_uk: "Чи варто нам витратити 20 хвилин на короткий діагностичний дзвінок?",
    ask_en: "Would it be worth 20 minutes for a short diagnostic call?",
    min_qualification: 0.3,
  },
  {
    level: 4,
    name: "info_exchange",
    ask_uk: "Що вам треба побачити, щоб внутрішньо просунути це на наступний крок?",
    ask_en: "What would you need to see to move this internally?",
    min_qualification: 0.4,
  },
  {
    level: 5,
    name: "stakeholder_intro",
    ask_uk: "Хто ще з вашої команди має бути на наступному дзвінку?",
    ask_en: "Who else on your team should be on the next call?",
    min_qualification: 0.5,
  },
  {
    level: 6,
    name: "proposal_scope",
    ask_uk: "Якщо я підготую пропозицію на цю зону — коли вам зручно її пройти?",
    ask_en: "If I put together a proposal for this scope, when could we walk through it?",
    min_qualification: 0.65,
  },
  {
    level: 7,
    name: "close",
    ask_uk: "Ми домовились по обʼєму і ціні. Готові підписати сьогодні?",
    ask_en: "We're aligned on scope and price. Ready to sign today?",
    min_qualification: 0.8,
  },
];

/**
 * Find the highest rung the rep can safely ask for given the current
 * qualification score. Returns `null` when qualification is too low even
 * for rung 1.
 */
export function nextRung(qual: QualificationScore, current: number): CommitmentRung | null {
  const target = LADDER.find(
    (r) => r.level === current + 1 && qual.total >= r.min_qualification,
  );
  return target ?? null;
}

/**
 * Convert the recommended rung into an `AdvisorAction`. `painPhrase` is
 * optional — it substitutes into the level-2 template.
 */
export function rungToAction(
  rung: CommitmentRung,
  language: "uk" | "en",
  stage: SalesStage,
  painPhrase?: string,
): AdvisorAction {
  const raw = language === "uk" ? rung.ask_uk : rung.ask_en;
  const script = painPhrase ? raw.replace("{pain}", painPhrase) : raw.replace("{pain}", "це");

  const urgency = Math.min(1, 0.2 + 0.12 * rung.level);
  return {
    kind: "make_commitment_ask",
    headline: language === "uk" ? "Запитай мікро-згоду" : "Ask for a micro-commitment",
    rationale:
      language === "uk"
        ? `Наступна безпечна сходинка — «${rung.name}» (рівень ${rung.level}). MEDDPICC-індекс дозволяє.`
        : `Next safe rung is "${rung.name}" (level ${rung.level}). MEDDPICC index supports it.`,
    script,
    framework: "Sandler / commitment ladder",
    confidence: 0.7,
    urgency: stage === "close" ? Math.max(0.9, urgency) : urgency,
  };
}
