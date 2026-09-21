/**
 * src/features/voice/lib/advisor/sales-advisor.ts
 *
 * Top-level aggregator. Takes a transcript, returns an `AdvisorReadout`
 * with the top-3 ranked next-best actions.
 *
 * IMPORTANT: this is a DECISION SUPPORT tool, not a decision-maker. It
 * NEVER auto-sends anything, NEVER moves pipeline stage on its own,
 * NEVER changes lead status. It only produces recommendations for the
 * human rep. See docs/SALES-ADVISOR.md for the design contract and the
 * ethical guardrails.
 */

import { computeTalkRatio } from "../talk-ratio";
import { detectObjections, type Archetype } from "../objection-engine-v2";
import { detectStage } from "./stage-detector";
import { detectSignals, expectedSignalsAtStage } from "./buying-signals";
import { scoreQualification } from "./qualification";
import { nextRung, rungToAction } from "./commitment-ladder";
import { responseAction } from "./objection-responses";
import { playbookAction } from "./playbook";
import type {
  AdvisorAction,
  AdvisorInput,
  AdvisorReadout,
  BuyingSignal,
  DealHealth,
  SalesStage,
} from "./types";
export * from "./types";
export * from "./placeholder-resolver";
export * from "./stage-detector";
export * from "./buying-signals";
export * from "./qualification";
export * from "./commitment-ladder";
export * from "./objection-responses";
export * from "./playbook";

/** Rung currently reached. Heuristic: 1 rung per satisfied MEDDPICC field. */
function currentLadderPosition(qualTotal: number): number {
  return Math.floor(qualTotal * 7);
}

function healthLabel(
  coverage: number,
  monologueRisk: number,
  openObjections: number,
  signals: readonly BuyingSignal[],
): DealHealth["label"] {
  if (signals.includes("explicit_interest") && openObjections === 0) return "ready_to_close";
  if (monologueRisk > 0.6 || openObjections >= 3) return "at_risk";
  if (signals.includes("champion_language") || signals.includes("success_criteria")) return "engaged";
  if (coverage > 0.3) return "warming";
  return "cold";
}

function stageCoverage(reachedStages: Set<SalesStage>): number {
  const total = 7;
  return reachedStages.size / total;
}

/**
 * Rank a set of candidate actions:
 *   1. Handle-objection beats everything when there's an open objection.
 *   2. Disqualify wins if no pain AND no interest after 15+ turns.
 *   3. Slow-down beats commitment-ask when monologue risk is high.
 *   4. Commitment-ask ranks by rung × qualification.
 *   5. Ask-question is the fallback.
 * Ties broken by confidence × urgency.
 */
function rank(actions: readonly AdvisorAction[]): AdvisorAction[] {
  const priority: Record<AdvisorAction["kind"], number> = {
    handle_objection: 100,
    slow_down: 90,
    de_risk: 80,
    disqualify: 70,
    make_commitment_ask: 60,
    book_next_step: 55,
    advance_stage: 50,
    ask_question: 40,
  };
  return [...actions]
    .sort((a, b) => {
      const p = priority[b.kind] - priority[a.kind];
      if (p !== 0) return p;
      return b.confidence * b.urgency - a.confidence * a.urgency;
    })
    .slice(0, 3);
}

export function advise(
  input: AdvisorInput,
  archetypes: readonly Archetype[],
): AdvisorReadout {
  const { transcript, language, meta } = input;

  const ratio = computeTalkRatio(transcript);
  const stageDet = detectStage(transcript);
  const signals = detectSignals(transcript);
  const objs = detectObjections(transcript, archetypes);
  const qual = scoreQualification(transcript, signals);

  // Track which stages have been reached during THIS call
  const reached = new Set<SalesStage>();
  reached.add(stageDet.stage);
  if (signals.includes("current_solution_pain")) reached.add("discovery");
  if (signals.includes("success_criteria")) reached.add("vision");
  if (signals.includes("budget_stated") || signals.includes("timeline_stated")) reached.add("proposal");
  if (objs.events.length > 0) reached.add("objection");
  if (signals.includes("explicit_interest")) reached.add("close");

  const coverage = stageCoverage(reached);
  const health: DealHealth = {
    coverage,
    monologueRisk: ratio.monologueRisk ? Math.max(0.7, ratio.ratio) : ratio.ratio,
    openObjectionCount: objs.open.length,
    label: healthLabel(coverage, ratio.ratio, objs.open.length, signals),
  };

  const expected = expectedSignalsAtStage(stageDet.stage);
  const missing = expected.filter((s) => !signals.includes(s));

  const candidates: AdvisorAction[] = [];

  // 1. Highest-priority: any OPEN objection gets a scripted response.
  for (const ev of objs.open) {
    const a = responseAction(ev.archetype, language);
    if (a) candidates.push(a);
  }

  // 2. Monologue slow-down.
  if (ratio.monologueRisk) {
    candidates.push({
      kind: "slow_down",
      headline: language === "uk" ? "Ти монологізуєш — постав паузу" : "You're monologuing — pause",
      rationale:
        language === "uk"
          ? `Talk-ratio ${Math.round(ratio.ratio * 100)}%. Задай відкрите питання і мовчи 3 секунди.`
          : `Talk-ratio ${Math.round(ratio.ratio * 100)}%. Ask an open question, then hold silence for 3 seconds.`,
      framework: "Chris Voss — mirroring",
      confidence: 0.9,
      urgency: 0.9,
    });
  }

  // 3. Disqualify — after 15 real turns with zero pain and zero interest.
  if (
    ratio.turns >= 15 &&
    !signals.includes("current_solution_pain") &&
    !signals.includes("explicit_interest")
  ) {
    candidates.push({
      kind: "disqualify",
      headline: language === "uk" ? "Це не фіт — вежливо завершуй" : "Not a fit — close politely",
      rationale:
        language === "uk"
          ? "15+ ходів без болю і без інтересу. Продовжувати = змарнована година."
          : "15+ turns with no pain signal and no explicit interest. Continuing wastes an hour.",
      framework: "Sandler — negative reverse",
      confidence: 0.7,
      urgency: 0.6,
    });
  }

  // 4. Missing signal → ask for it (SPIN gap fishing).
  if (missing.length > 0) {
    const first = missing[0];
    candidates.push({
      kind: "ask_question",
      headline: language === "uk" ? `Дізнайся: ${first}` : `Fish for: ${first}`,
      rationale:
        language === "uk"
          ? `Стадія «${stageDet.stage}» очікує сигнал «${first}», а його ще немає в розмові.`
          : `Stage "${stageDet.stage}" expects signal "${first}" — not surfaced yet.`,
      framework: "SPIN gap analysis",
      confidence: 0.55,
      urgency: 0.5,
    });
  }

  // 5. Commitment-ladder — next safe rung. Guarded: no commitment-ask when
  // health is at_risk or when we haven't even landed a pain signal.
  const canAskCommitment =
    health.label !== "at_risk" && signals.includes("current_solution_pain");
  if (canAskCommitment) {
    const rung = nextRung(qual, currentLadderPosition(qual.total));
    if (rung) {
      candidates.push(rungToAction(rung, language, stageDet.stage));
    }
  }

  // 6. Fallback playbook question.
  const play = playbookAction(stageDet.stage, language);
  if (play) candidates.push(play);

  // 7. Book next step when in close AND explicit interest.
  if (stageDet.stage === "close" && signals.includes("explicit_interest")) {
    const elapsedMin = meta?.elapsedSec ? Math.round(meta.elapsedSec / 60) : null;
    candidates.push({
      kind: "book_next_step",
      headline: language === "uk" ? "Забронюй наступний крок ЗАРАЗ" : "Book the next step NOW",
      rationale:
        language === "uk"
          ? `Клієнт готовий. ${elapsedMin ? `Минуло ${elapsedMin} хв — не тягни.` : ""} Домовляйся про конкретну дату.`
          : `Buyer is ready. ${elapsedMin ? `${elapsedMin} min elapsed — don't stall.` : ""} Lock a specific date.`,
      framework: "Assumptive close",
      confidence: 0.95,
      urgency: 1.0,
    });
  }

  const actions = rank(candidates);

  return {
    stage: stageDet.stage,
    stageConfidence: stageDet.confidence,
    signals,
    openObjections: objs.open,
    addressedObjections: objs.addressed,
    qualification: qual,
    actions,
    health,
    missing,
  };
}
