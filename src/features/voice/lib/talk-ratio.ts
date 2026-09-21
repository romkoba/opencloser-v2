/**
 * src/features/voice/lib/talk-ratio.ts
 *
 * Deterministic, LLM-free talk-ratio + monologue-risk from a WarRoom transcript.
 * Wire target: `src/features/voice/lib/talk-ratio.ts`.
 *
 * Roadmap: docs/HARDENING-ROADMAP.md P1 #10.
 *
 * Rules (SALES-DEBRIEF-SCHEMA.md §3):
 *   talk_ratio = agent_words / (agent_words + prospect_words)
 *   monologue risk fires when talk_ratio > 0.65 across at least MIN_TURNS turns.
 *
 * Contract: pure function, no I/O. Safe to call every tick in WarRoom HUD.
 */

export type TranscriptRole = "model" | "assistant" | "agent" | "user" | "prospect" | "system";

export interface TranscriptLine {
  id?: string;
  role: TranscriptRole;
  text: string;
  timestamp?: number;
}

export interface TalkRatio {
  ratio: number;              // 0..1; 1 = agent-only, 0 = prospect-only
  agentWords: number;
  prospectWords: number;
  turns: number;              // non-system turns considered
  monologueRisk: boolean;     // ratio > MONOLOGUE_THRESHOLD AND turns >= MIN_TURNS
}

export const MONOLOGUE_THRESHOLD = 0.65;
export const MIN_TURNS_FOR_RISK = 6;

const AGENT_ROLES: ReadonlySet<TranscriptRole> = new Set(["model", "assistant", "agent"]);
const PROSPECT_ROLES: ReadonlySet<TranscriptRole> = new Set(["user", "prospect"]);

/** Count words. Splits on Unicode whitespace; ignores empty strings. */
export function countWords(text: string): number {
  if (!text) return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/u).length;
}

export function computeTalkRatio(transcript: readonly TranscriptLine[]): TalkRatio {
  let agentWords = 0;
  let prospectWords = 0;
  let turns = 0;

  for (const line of transcript) {
    if (!line || !line.text) continue;
    const w = countWords(line.text);
    if (AGENT_ROLES.has(line.role)) {
      agentWords += w;
      turns += 1;
    } else if (PROSPECT_ROLES.has(line.role)) {
      prospectWords += w;
      turns += 1;
    }
  }

  const total = agentWords + prospectWords;
  const ratio = total === 0 ? 0 : agentWords / total;
  const monologueRisk = ratio > MONOLOGUE_THRESHOLD && turns >= MIN_TURNS_FOR_RISK;

  return { ratio, agentWords, prospectWords, turns, monologueRisk };
}

/**
 * Coaching hint for live WarRoom HUD. Language: uk (matches persona locale).
 * Return `null` when no hint is warranted.
 */
export function talkRatioHint(t: TalkRatio): string | null {
  if (t.turns < MIN_TURNS_FOR_RISK) return null;
  if (t.monologueRisk) {
    const pct = Math.round(t.ratio * 100);
    return `Ти говориш ${pct}% часу. Постав відкрите питання і зроби паузу на 3 секунди.`;
  }
  if (t.ratio < 0.15) {
    return "Клієнт веде розмову. Поверни контроль — резюмуй біль і запропонуй наступний крок.";
  }
  return null;
}
