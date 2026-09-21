import { describe, it, expect } from "vitest";
import { scoreQualification } from "../qualification";
import { detectSignals } from "../buying-signals";
import { HEALTHY_DISCOVERY, OBJECTION_STORM } from "./fixtures";

describe("scoreQualification", () => {
  it("scores healthy discovery high", () => {
    const signals = detectSignals(HEALTHY_DISCOVERY);
    const q = scoreQualification(HEALTHY_DISCOVERY, signals);
    expect(q.total).toBeGreaterThan(0.5);
    expect(q.metrics).toBe(1);            // "20 hours per week"
    expect(q.identify_pain).toBe(1);
    expect(q.champion).toBe(1);
    expect(q.economic_buyer).toBe(1);     // "my CTO Anna"
  });

  it("scores objection storm low", () => {
    const signals = detectSignals(OBJECTION_STORM);
    const q = scoreQualification(OBJECTION_STORM, signals);
    expect(q.total).toBeLessThan(0.3);
  });

  it("total is within [0,1]", () => {
    const q = scoreQualification(HEALTHY_DISCOVERY, detectSignals(HEALTHY_DISCOVERY));
    expect(q.total).toBeGreaterThanOrEqual(0);
    expect(q.total).toBeLessThanOrEqual(1);
  });
});
