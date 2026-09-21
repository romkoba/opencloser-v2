/**
 * src/features/voice/lib/advisor/stage-detector.ts
 *
 * Deterministic 7-stage sales-conversation classifier.
 *
 * Contract: pure. No I/O. Safe to call every 500ms in WarRoom.
 */

import type { TranscriptLine } from "../talk-ratio";
import type { SalesStage } from "./types";

const AGENT_ROLES = new Set(["model", "assistant", "agent"]);
const PROSPECT_ROLES = new Set(["user", "prospect"]);

interface StageEvidence {
  agent_triggers: readonly string[];
  prospect_triggers: readonly string[];
  /** Prior weight — used when the transcript is empty / very short. */
  prior: number;
}

const EVIDENCE: Record<SalesStage, StageEvidence> = {
  opening: {
    agent_triggers: [
      "вітаю", "мене звати", "hi", "hello", "thanks for taking", "маєте кілька хвилин",
      "чи маєте", "is now a good time", "quickly introduce", "коротко представлюсь",
    ],
    prospect_triggers: ["hello", "hi", "вітаю", "yes go ahead", "so what", "давайте"],
    prior: 0.4,
  },
  discovery: {
    agent_triggers: [
      "розкажіть", "як зараз", "who handles", "how do you currently", "розкажи трохи",
      "how many", "скільки", "which tools", "яким інструментом", "who owns",
      "what does your", "як виглядає ваш", "як побудований",
    ],
    prospect_triggers: [
      "we use", "ми користуємось", "our team is", "у нас команда", "we have",
      "у нас", "currently we", "зараз ми",
    ],
    prior: 0.1,
  },
  diagnosis: {
    agent_triggers: [
      "що це вам коштує", "скільки часу ви втрачаєте", "how does that impact",
      "what does it cost you", "impact", "які наслідки", "if you do not solve",
      "якщо не вирішити", "how often", "скільки разів",
    ],
    prospect_triggers: [
      "we lose", "ми втрачаємо", "the problem is", "проблема в тому",
      "it costs us", "нам це коштує", "we spend", "ми витрачаємо",
      "frustrating", "painful", "болить",
    ],
    prior: 0.05,
  },
  vision: {
    agent_triggers: [
      "уявіть якщо", "imagine if", "what would it mean if", "уявімо що",
      "if this were solved", "picture a world where", "у ідеальному сценарії",
    ],
    prospect_triggers: [
      "that would be great", "було б круто", "if we could", "якби ми могли",
      "how does yours", "як у вас", "how would it work",
    ],
    prior: 0.05,
  },
  proposal: {
    agent_triggers: [
      "let me walk you through", "давайте покажу", "our pricing", "наша ціна",
      "the package", "пакет включає", "here's how it works", "ось як це працює",
      "typical clients pay", "клієнти зазвичай",
    ],
    prospect_triggers: [
      "how much", "скільки коштує", "what's the price", "яка ціна",
      "send me a proposal", "надішліть пропозицію", "what's included",
    ],
    prior: 0.05,
  },
  objection: {
    agent_triggers: [
      "understand your concern", "розумію", "let me address that", "давайте я поясню",
    ],
    prospect_triggers: [
      "too expensive", "дорого", "not the right time", "не зараз",
      "need to think", "мені треба подумати", "not sure", "не впевнений",
      "already using", "вже користуємось", "no budget", "немає бюджету",
    ],
    prior: 0.05,
  },
  close: {
    agent_triggers: [
      "shall we", "як ви дивитесь на те щоб", "давайте домовимось",
      "let's book", "давайте забронюємо", "next step would be", "наступний крок",
      "does that work for you", "вам це підходить",
    ],
    prospect_triggers: [
      "let's do it", "давайте", "sign me up", "погоджуюсь", "we're in",
      "let's move forward", "продовжуємо", "when can we start", "коли можемо почати",
    ],
    prior: 0.3,
  },
};

function normalise(s: string): string {
  return s.toLowerCase().replace(/\s+/gu, " ").trim();
}

function countHits(text: string, triggers: readonly string[]): number {
  const n = normalise(text);
  let hits = 0;
  for (const t of triggers) if (n.includes(t)) hits += 1;
  return hits;
}

export interface StageDetection {
  stage: SalesStage;
  confidence: number;
  scores: Record<SalesStage, number>;
}

/**
 * Sliding-window classifier. We look at the LAST 20 turns because opening
 * signals from turn 1 should not keep pulling the classifier back once the
 * conversation has moved on.
 */
export function detectStage(transcript: readonly TranscriptLine[]): StageDetection {
  const window = transcript.slice(-20);
  const scores: Record<SalesStage, number> = {
    opening: EVIDENCE.opening.prior,
    discovery: EVIDENCE.discovery.prior,
    diagnosis: EVIDENCE.diagnosis.prior,
    vision: EVIDENCE.vision.prior,
    proposal: EVIDENCE.proposal.prior,
    objection: EVIDENCE.objection.prior,
    close: EVIDENCE.close.prior,
  };

  // Recency weight — more recent turns matter more (linear ramp 0.3 → 1.0).
  const n = window.length;
  window.forEach((line, i) => {
    const w = n === 0 ? 1 : 0.3 + 0.7 * ((i + 1) / n);
    for (const stage of Object.keys(EVIDENCE) as SalesStage[]) {
      const ev = EVIDENCE[stage];
      if (AGENT_ROLES.has(line.role)) {
        scores[stage] += w * countHits(line.text, ev.agent_triggers);
      } else if (PROSPECT_ROLES.has(line.role)) {
        // Prospect signals weigh 1.5× — the buyer's language is the ground truth.
        scores[stage] += 1.5 * w * countHits(line.text, ev.prospect_triggers);
      }
    }
  });

  // Explicit-close override: if the prospect said any close trigger in the
  // last 5 turns, we ARE in close — regardless of priors.
  const recent5 = transcript.slice(-5);
  let sawCloseSignal = false;
  for (const line of recent5) {
    if (!PROSPECT_ROLES.has(line.role)) continue;
    if (countHits(line.text, EVIDENCE.close.prospect_triggers) > 0) {
      sawCloseSignal = true;
      break;
    }
  }
  if (sawCloseSignal) {
    scores.close += 5;
  }

  // Objection-supersedes-close rule: an open objection in the LAST 3 turns
  // beats close signals.
  const recent3 = transcript.slice(-3);
  for (const line of recent3) {
    if (!PROSPECT_ROLES.has(line.role)) continue;
    if (countHits(line.text, EVIDENCE.objection.prospect_triggers) > 0) {
      scores.objection += 6;
      break;
    }
  }

  let best: SalesStage = "opening";
  let bestScore = -Infinity;
  for (const stage of Object.keys(scores) as SalesStage[]) {
    if (scores[stage] > bestScore) {
      bestScore = scores[stage];
      best = stage;
    }
  }

  const total = Object.values(scores).reduce((s, v) => s + Math.max(0, v), 0);
  const confidence = total === 0 ? 0 : Math.min(1, bestScore / total);

  return { stage: best, confidence, scores };
}
