import { describe, it, expect } from "vitest";
import {
  computeTalkRatio,
  countWords,
  MONOLOGUE_THRESHOLD,
  MIN_TURNS_FOR_RISK,
  talkRatioHint,
  type TranscriptLine,
} from "../features/voice/lib/talk-ratio";

describe("talk-ratio: countWords", () => {
  it("returns 0 for empty / whitespace", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   \t\n  ")).toBe(0);
  });
  it("counts unicode words correctly", () => {
    expect(countWords("привіт світ")).toBe(2);
    expect(countWords("hello   world   foo")).toBe(3);
  });
});

describe("talk-ratio: computeTalkRatio", () => {
  it("returns 0 ratio for empty transcript", () => {
    const t = computeTalkRatio([]);
    expect(t.ratio).toBe(0);
    expect(t.turns).toBe(0);
    expect(t.monologueRisk).toBe(false);
  });

  it("computes 0.5 for balanced dialogue", () => {
    const transcript: TranscriptLine[] = [
      { role: "model", text: "one two three" },
      { role: "user", text: "four five six" },
    ];
    expect(computeTalkRatio(transcript).ratio).toBeCloseTo(0.5, 5);
  });

  it("fires monologue risk when agent > threshold and enough turns", () => {
    const transcript: TranscriptLine[] = [];
    for (let i = 0; i < MIN_TURNS_FOR_RISK; i++) {
      transcript.push({ role: "model", text: "a".repeat(1) + " " + "b".repeat(1) + " " + "c".repeat(1) });
      transcript.push({ role: "user", text: "ok" });
    }
    const t = computeTalkRatio(transcript);
    expect(t.turns).toBeGreaterThanOrEqual(MIN_TURNS_FOR_RISK);
    expect(t.ratio).toBeGreaterThan(MONOLOGUE_THRESHOLD);
    expect(t.monologueRisk).toBe(true);
    expect(talkRatioHint(t)).toMatch(/Постав відкрите питання/);
  });

  it("suggests taking control when prospect dominates", () => {
    const transcript: TranscriptLine[] = [];
    for (let i = 0; i < MIN_TURNS_FOR_RISK; i++) {
      transcript.push({ role: "user", text: "багато слів у клієнта тут дуже багато" });
      transcript.push({ role: "model", text: "ok" });
    }
    const t = computeTalkRatio(transcript);
    expect(t.ratio).toBeLessThan(0.15);
    expect(talkRatioHint(t)).toMatch(/Поверни контроль/);
  });

  it("ignores system messages", () => {
    const t = computeTalkRatio([
      { role: "system", text: "a b c d e f g h" },
      { role: "user", text: "hi" },
    ]);
    expect(t.agentWords).toBe(0);
    expect(t.prospectWords).toBe(1);
  });
});
