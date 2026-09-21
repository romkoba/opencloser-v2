/**
 * src/features/voice/lib/advisor/qualification.ts
 *
 * MEDDPICC-lite scorer. Each dimension is 0..1 based on observed signals —
 * we do NOT ask the rep to type the score, and we do NOT ask an LLM to
 * "estimate" it. Deterministic mapping from the buying-signal set + a few
 * transcript heuristics.
 *
 * Publish limitation: this is a proxy, not a probability of winning the
 * deal. It's used to gate commitment-ladder rungs. Do not put it on a
 * customer-facing dashboard as "close probability".
 */

import type { TranscriptLine } from "../talk-ratio";
import type { BuyingSignal, QualificationScore } from "./types";

const PROSPECT_ROLES = new Set(["user", "prospect"]);

function has(signals: readonly BuyingSignal[], s: BuyingSignal): number {
  return signals.includes(s) ? 1 : 0;
}

function anyProspectMatch(transcript: readonly TranscriptLine[], patterns: RegExp[]): number {
  for (const line of transcript) {
    if (!PROSPECT_ROLES.has(line.role)) continue;
    for (const p of patterns) if (p.test(line.text)) return 1;
  }
  return 0;
}

export function scoreQualification(
  transcript: readonly TranscriptLine[],
  signals: readonly BuyingSignal[],
): QualificationScore {
  // METRICS — did the prospect quantify pain?
  const metrics = Math.max(
    0.6 * has(signals, "current_solution_pain"),
    0.9 *
      anyProspectMatch(transcript, [
        /\d+\s?(hours?|годин)/i,
        /\d+\s?(days?|днів)/i,
        /\d+\s?(percent|%|відсотк)/i,
        /\d+x/i,
      ]),
  );

  // ECONOMIC BUYER — is the decision maker known?
  const economic_buyer = has(signals, "decision_maker_named");

  // DECISION CRITERIA — is there a "success looks like" statement?
  const decision_criteria = has(signals, "success_criteria");

  // DECISION PROCESS — did they describe steps / stakeholders / timing?
  const decision_process = Math.max(
    0.7 * has(signals, "timeline_stated"),
    1.0 *
      anyProspectMatch(transcript, [
        /procurement/i, /закупівл/i, /legal review/i, /юридичний/i,
        /board approval/i, /рада директорів/i, /next step is/i, /наступний крок/i,
      ]),
  );

  // IDENTIFY PAIN — has explicit pain been named?
  const identify_pain = has(signals, "current_solution_pain");

  // CHAMPION — is prospect using inclusive "we/us/our team"?
  const champion = has(signals, "champion_language");

  // COMPETITION — did they mention a competitor or existing solution?
  const competition = anyProspectMatch(transcript, [
    /already use/i, /вже користуємось/i, /we're on/i, /ми на/i,
    /looking at/i, /розглядаємо/i, /also evaluating/i, /також дивимось/i,
  ]);

  const raw =
    metrics + economic_buyer + decision_criteria + decision_process + identify_pain + champion + competition;
  const total = raw / 7;

  return {
    metrics,
    economic_buyer,
    decision_criteria,
    decision_process,
    identify_pain,
    champion,
    competition,
    total,
  };
}
