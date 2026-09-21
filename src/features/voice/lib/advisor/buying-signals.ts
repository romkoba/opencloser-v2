/**
 * src/features/voice/lib/advisor/buying-signals.ts
 *
 * Empirical buyer-intent signal detector. Same phrase-map contract as
 * `objection-engine-v2` — no LLM, deterministic, cheap to call every turn.
 *
 * Signal list matches the Gong/Chorus published "buying signals" taxonomy
 * (public research; not their proprietary model). Missing a signal is as
 * important as spotting one — `expectedSignalsAtStage()` returns the set
 * a healthy call SHOULD have surfaced by the given stage.
 */

import type { TranscriptLine } from "../talk-ratio";
import type { BuyingSignal, SalesStage } from "./types";

const PROSPECT_ROLES = new Set(["user", "prospect"]);

interface SignalRule {
  patterns: readonly (string | RegExp)[];
}

const RULES: Record<BuyingSignal, SignalRule> = {
  budget_stated: {
    patterns: [
      /\$\s?\d/, /€\s?\d/, /\d+\s?к\b/i, /\d+\s?k\b/i, /бюджет/i, /budget of/i,
      /we have \$?\d/i, /ми маємо \$?\d/i,
    ],
  },
  timeline_stated: {
    patterns: [
      /by q[1-4]/i, /next month/i, /next quarter/i, /наступного місяця/i,
      /this year/i, /цього року/i, /within \d+ (weeks|months|days)/i,
      /за \d+ (тижнів|місяців|днів)/i, /до кінця/i,
    ],
  },
  decision_maker_named: {
    patterns: [
      /i'd need to talk to/i, /мені треба поговорити з/i,
      /\bmy\s+(boss|cto|cfo|ceo|cmo|vp|head|director|manager|lead)\b/i,
      /\bмій\s+(cto|cfo|ceo|cmo|vp|керівник|директор|тімлід|менеджер)\b/i,
      /\bмоя\s+(команда|керівниц)/i,
      /the decision is/i, /рішення приймає/i,
      // "I + my <role>" pattern common in mixed-language calls.
      /(я|i)\s*\+\s*(мій|my)/i,
    ],
  },
  current_solution_pain: {
    patterns: [
      /breaks/i, /падає/i, /ламається/i, /doesn't work/i, /не працює/i,
      /too slow/i, /надто повільно/i, /manual/i, /вручну/i,
      /we spend .+ hours/i, /витрачаємо .+ годин/i, /pain point/i, /болить/i,
    ],
  },
  success_criteria: {
    patterns: [
      /what would matter/i, /для мене важливо/i, /для нас важливо/i,
      /success would mean/i, /успіх це/i, /the win would be/i,
      /if this works/i, /якщо це спрацює/i,
    ],
  },
  explicit_interest: {
    patterns: [
      /how do we start/i, /як почати/i, /where do we sign/i, /де підписати/i,
      /send (me )?a proposal/i, /надішліть пропозицію/i, /коли можемо почати/i,
      /коли стартуємо/i, /давайте пробувати/i, /let's try/i,
    ],
  },
  reference_ask: {
    patterns: [
      /case stud(y|ies)/i, /кейси/i, /кейс/i, /reference customer/i,
      /референс/i, /хто вже користується/i, /who uses (this|it)/i,
      /like us/i, /схожі на нас/i,
    ],
  },
  champion_language: {
    // ANY first-person plural about "us using the product" — heuristic;
    // we require BOTH "we/us/our" AND a product-verb near it.
    patterns: [
      /we would (need|use|want|try)/i, /ми б (мали|використовували|хотіли)/i,
      /our team could/i, /наша команда могла б/i, /коли ми запустимо/i,
      /when we launch/i,
    ],
  },
};

function matches(text: string, rule: SignalRule): boolean {
  for (const p of rule.patterns) {
    if (typeof p === "string") {
      if (text.toLowerCase().includes(p.toLowerCase())) return true;
    } else {
      if (p.test(text)) return true;
    }
  }
  return false;
}

export function detectSignals(transcript: readonly TranscriptLine[]): BuyingSignal[] {
  const seen = new Set<BuyingSignal>();
  for (const line of transcript) {
    if (!PROSPECT_ROLES.has(line.role)) continue;
    for (const key of Object.keys(RULES) as BuyingSignal[]) {
      if (seen.has(key)) continue;
      if (matches(line.text, RULES[key])) seen.add(key);
    }
  }
  return Array.from(seen);
}

/**
 * The signals a healthy call SHOULD have surfaced by the given stage.
 * Anything present in this set but missing from `detectSignals()` is a
 * "gap the rep should fish for next".
 */
export function expectedSignalsAtStage(stage: SalesStage): BuyingSignal[] {
  switch (stage) {
    case "opening":
      return [];
    case "discovery":
      return ["current_solution_pain"];
    case "diagnosis":
      return ["current_solution_pain", "success_criteria"];
    case "vision":
      return ["current_solution_pain", "success_criteria", "champion_language"];
    case "proposal":
      return [
        "current_solution_pain",
        "success_criteria",
        "champion_language",
        "budget_stated",
        "timeline_stated",
        "decision_maker_named",
      ];
    case "objection":
      return [
        "current_solution_pain",
        "success_criteria",
        "decision_maker_named",
      ];
    case "close":
      return [
        "current_solution_pain",
        "success_criteria",
        "decision_maker_named",
        "explicit_interest",
        "champion_language",
      ];
  }
}
