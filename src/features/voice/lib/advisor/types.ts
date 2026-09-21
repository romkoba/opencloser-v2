/**
 * src/features/voice/lib/advisor/types.ts
 *
 * Shared types for the OpenCloser Sales Advisor engine.
 *
 * Design principle (from RESEARCH-OPENCLOSER-SALES §6 "Copy invariants"):
 * every recommendation must be structured, source-attributed, and framework-
 * named. NO natural-language "just push harder" hints — those are what the
 * legacy `objection-engine` did and why sales coaching fell flat.
 *
 * All frameworks referenced (SPIN, Challenger, MEDDPICC, Sandler) are
 * public sales methodologies with published playbooks — we cite the
 * framework so the recruiter can look it up if they disagree with the AI.
 */

import type { TranscriptLine } from "../talk-ratio";
import type { ObjectionEvent } from "../objection-engine-v2";

/** Sandler / SPIN / Challenger unified 7-stage model. */
export type SalesStage =
  | "opening"          // rapport, agenda, permission
  | "discovery"        // SPIN: Situation + Problem questions
  | "diagnosis"        // SPIN: Implication questions; MEDDPICC pain quantification
  | "vision"           // SPIN: Need-Payoff; Challenger reframe
  | "proposal"         // pricing / scope
  | "objection"        // active objection handling
  | "close";           // commitment ask

/** Empirically-tracked buyer signal — Gong-style. */
export type BuyingSignal =
  | "budget_stated"        // "we have $X" / "budget is Y"
  | "timeline_stated"      // "by Q1" / "next month"
  | "decision_maker_named" // "I'd need to talk to Anna"
  | "current_solution_pain" // "the current tool breaks when…"
  | "success_criteria"     // "what would matter for us is…"
  | "explicit_interest"    // "how do we start" / "send a proposal"
  | "reference_ask"        // "do you have case studies"
  | "champion_language";   // "us / we / our team" > "you / your product"

/** Category of thing the advisor asks the rep to do next. */
export type ActionKind =
  | "ask_question"          // scripted open question
  | "handle_objection"      // structured rebuttal from KB
  | "advance_stage"         // move to next stage
  | "make_commitment_ask"   // micro-commitment
  | "de_risk"               // give reassurance / social proof
  | "slow_down"             // rep is monologuing / pushing too hard
  | "book_next_step"        // schedule the follow-up
  | "disqualify";           // stop selling — bad fit

/** One recommendation surfaced to the WarRoom HUD. */
export interface AdvisorAction {
  kind: ActionKind;
  /** ≤12-word imperative — the exact thing to say/do next. */
  headline: string;
  /** 1-2 sentences: why THIS action, right NOW. Cites the signal / stage. */
  rationale: string;
  /** Optional scripted line the rep can read verbatim. Language: uk / en per persona. */
  script?: string;
  /** Sales framework anchor (SPIN, Challenger, MEDDPICC, Sandler, custom). */
  framework?: string;
  /** KB source with updated-at — required for any numeric claim (price, guarantee, timeline). */
  sources?: Array<{ id: string; updated_at: string }>;
  /**
   * 0..1 confidence. NOT a probability of closing — it's the advisor's
   * confidence that this is the right next action given the observed
   * signals. Do NOT market this as "closing probability".
   */
  confidence: number;
  /**
   * 0..1 urgency — how much cost is incurred by waiting one more turn.
   * Higher → the HUD should highlight it in orange/red.
   */
  urgency: number;
}

/** Full advisor output for one transcript observation. */
export interface AdvisorReadout {
  stage: SalesStage;
  stageConfidence: number;
  signals: BuyingSignal[];
  openObjections: ObjectionEvent[];
  addressedObjections: ObjectionEvent[];
  /** MEDDPICC-style qualification score, 0..7. */
  qualification: QualificationScore;
  /** Top-3 next-best actions, ranked. */
  actions: AdvisorAction[];
  /** Deal-health snapshot — for the pipeline card, NOT for the founder to bank on. */
  health: DealHealth;
  /** Signals that were EXPECTED at this stage but never surfaced — what the rep should fish for. */
  missing: BuyingSignal[];
}

/** MEDDPICC-lite. Each field is 0..1: how well the rep uncovered it. */
export interface QualificationScore {
  metrics: number;         // quantified pain / value
  economic_buyer: number;  // is the DM named
  decision_criteria: number;
  decision_process: number;
  identify_pain: number;
  champion: number;
  competition: number;
  /** Sum / 7 — the "MEDDPICC index". */
  total: number;
}

export interface DealHealth {
  /**
   * 0..1 "coverage" — how many of the 7 stages have been reached
   * (proxy for depth of the conversation, NOT probability of close).
   */
  coverage: number;
  /** 0..1 monologue-risk from talk-ratio module. */
  monologueRisk: number;
  /** Number of unaddressed objections in the last 30 turns. */
  openObjectionCount: number;
  /** Human-readable label. */
  label: "cold" | "warming" | "engaged" | "at_risk" | "ready_to_close";
}

/** Everything needed to compute a readout. Pure-function contract. */
export interface AdvisorInput {
  transcript: readonly TranscriptLine[];
  /** Persona language: uk | en. Selects the phrasing of scripts. */
  language: "uk" | "en";
  /** Optional call metadata used for stage inference. */
  meta?: {
    /** Seconds since the call started. Used to weight urgency of `book_next_step`. */
    elapsedSec?: number;
    /** Product / service being sold — selects the playbook. */
    productId?: string;
  };
}
