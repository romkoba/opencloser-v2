/**
 * src/features/voice/lib/objection-engine-v2.ts
 *
 * Two-layer objection engine (replaces last-3-lines `String.includes()`).
 *
 * Layer 1 (fast): phrase-map hit → emit tentative `open` objection.
 * Layer 2 (evidence): if the NEXT agent turn contains any token from that
 *   archetype's `core_response` / framework, mark it `addressed`.
 *
 * Roadmap: docs/HARDENING-ROADMAP.md P1 #6.
 * Wire target: `src/features/voice/lib/objection-engine-v2.ts`.
 *
 * Contract: pure, no I/O. Callable on every transcript delta.
 */

import type { TranscriptLine } from "./talk-ratio";

export interface Archetype {
  id: string;
  label: string;
  triggers: readonly string[];
  core_response: string;
  framework: string;
  urgency: "low" | "medium" | "high";
}

export interface ObjectionEvent {
  archetype: string;
  quote: string;              // raw prospect line that triggered
  turnIndex: number;          // position in transcript
  addressed: boolean;
  productGap: boolean;        // no framework matched agent's reply
  severity: "low" | "medium" | "high";
}

export interface DetectResult {
  events: ObjectionEvent[];
  open: ObjectionEvent[];
  addressed: ObjectionEvent[];
}

/**
 * Sliding window — how far back we still consider a prospect line "current"
 * for objection detection. Anything older is archived.
 */
export const WINDOW = 30;

const AGENT_ROLES = new Set(["model", "assistant", "agent"]);
const PROSPECT_ROLES = new Set(["user", "prospect"]);

function normalise(s: string): string {
  return s.toLowerCase().replace(/\s+/gu, " ").trim();
}

function tokens(s: string): string[] {
  return normalise(s)
    .split(/[\s.,;:!?()"'«»]+/u)
    .filter((t) => t.length > 3);
}

/**
 * Detect a first matching archetype by phrase-map. First hit wins per line
 * (same semantics as the legacy engine, but returns a structured event).
 */
export function detectArchetype(text: string, archetypes: readonly Archetype[]): Archetype | null {
  const n = normalise(text);
  for (const arch of archetypes) {
    for (const trig of arch.triggers) {
      if (n.includes(normalise(trig))) return arch;
    }
  }
  return null;
}

/**
 * Given the FULL transcript window (up to WINDOW lines) and the archetype
 * catalogue, produce an ObjectionEvent list. `addressed` is set when the
 * NEXT agent turn after a prospect trigger contains any word from
 * `core_response` or `framework`.
 */
export function detectObjections(
  transcript: readonly TranscriptLine[],
  archetypes: readonly Archetype[],
): DetectResult {
  const window = transcript.slice(-WINDOW);
  const events: ObjectionEvent[] = [];

  for (let i = 0; i < window.length; i++) {
    const line = window[i];
    if (!PROSPECT_ROLES.has(line.role)) continue;
    const arch = detectArchetype(line.text, archetypes);
    if (!arch) continue;

    // Find next agent turn.
    let addressed = false;
    let productGap = true;
    for (let j = i + 1; j < window.length; j++) {
      if (!AGENT_ROLES.has(window[j].role)) continue;
      const replyTokens = new Set(tokens(window[j].text));
      const evidenceTokens = new Set([
        ...tokens(arch.core_response),
        ...tokens(arch.framework),
      ]);
      let hits = 0;
      for (const t of evidenceTokens) if (replyTokens.has(t)) hits += 1;
      // "Addressed" = at least 2 evidence tokens present (avoids single-word noise).
      if (hits >= 2) {
        addressed = true;
        productGap = false;
      } else {
        productGap = true;
      }
      break;
    }

    events.push({
      archetype: arch.id,
      quote: line.text,
      turnIndex: transcript.length - window.length + i,
      addressed,
      productGap,
      severity: arch.urgency,
    });
  }

  const open = events.filter((e) => !e.addressed);
  const addressed = events.filter((e) => e.addressed);
  return { events, open, addressed };
}
