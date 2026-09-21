import { describe, it, expect } from "vitest";
import { detectSignals, expectedSignalsAtStage } from "../buying-signals";
import { HEALTHY_DISCOVERY, OBJECTION_STORM } from "./fixtures";

describe("detectSignals", () => {
  it("finds pain, criteria, champion, budget, timeline, DM in healthy discovery", () => {
    const s = detectSignals(HEALTHY_DISCOVERY);
    expect(s).toContain("current_solution_pain");
    expect(s).toContain("success_criteria");
    expect(s).toContain("champion_language");
    expect(s).toContain("budget_stated");
    expect(s).toContain("timeline_stated");
    expect(s).toContain("decision_maker_named");
  });

  it("finds nothing useful in the objection storm", () => {
    const s = detectSignals(OBJECTION_STORM);
    expect(s).not.toContain("champion_language");
    expect(s).not.toContain("success_criteria");
    expect(s).not.toContain("budget_stated");
  });
});

describe("expectedSignalsAtStage", () => {
  it("opening expects nothing", () => {
    expect(expectedSignalsAtStage("opening")).toEqual([]);
  });

  it("close expects pain + criteria + DM + interest + champion", () => {
    const e = expectedSignalsAtStage("close");
    expect(e).toContain("current_solution_pain");
    expect(e).toContain("success_criteria");
    expect(e).toContain("decision_maker_named");
    expect(e).toContain("explicit_interest");
    expect(e).toContain("champion_language");
  });
});
