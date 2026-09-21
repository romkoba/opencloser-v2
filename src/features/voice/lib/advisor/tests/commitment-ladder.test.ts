import { describe, it, expect } from "vitest";
import { LADDER, nextRung, rungToAction } from "../commitment-ladder";
import type { QualificationScore } from "../types";

function q(total: number): QualificationScore {
  return {
    metrics: 0, economic_buyer: 0, decision_criteria: 0, decision_process: 0,
    identify_pain: 0, champion: 0, competition: 0, total,
  };
}

describe("nextRung", () => {
  it("returns rung 2 from rung 1 when qualification allows", () => {
    expect(nextRung(q(0.2), 1)?.level).toBe(2);
  });

  it("returns null when qualification below the next rung's min", () => {
    expect(nextRung(q(0.1), 3)).toBeNull(); // rung 4 needs 0.4
  });

  it("returns rung 7 only when qualification >= 0.8", () => {
    expect(nextRung(q(0.8), 6)?.level).toBe(7);
    expect(nextRung(q(0.7), 6)).toBeNull();
  });
});

describe("rungToAction", () => {
  it("substitutes {pain} placeholder", () => {
    const a = rungToAction(LADDER[1], "uk", "diagnosis", "втрата 20 годин");
    expect(a.script).toContain("втрата 20 годин");
  });

  it("has language-appropriate script", () => {
    const ru = rungToAction(LADDER[2], "uk", "diagnosis");
    const en = rungToAction(LADDER[2], "en", "diagnosis");
    expect(ru.script).not.toBe(en.script);
    expect(en.script).toMatch(/[A-Za-z]/);
  });

  it("close stage bumps urgency to at least 0.9", () => {
    const a = rungToAction(LADDER[6], "uk", "close");
    expect(a.urgency).toBeGreaterThanOrEqual(0.9);
  });
});
