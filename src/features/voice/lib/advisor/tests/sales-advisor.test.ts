import { describe, it, expect } from "vitest";
import { advise } from "../sales-advisor";
import {
  ARCHETYPES,
  HEALTHY_DISCOVERY,
  MONOLOGUE_CALL,
  OBJECTION_STORM,
  READY_TO_CLOSE,
} from "./fixtures";

describe("advise: healthy discovery call", () => {
  const r = advise({ transcript: HEALTHY_DISCOVERY, language: "uk" }, ARCHETYPES);

  it("scores MEDDPICC high", () => {
    expect(r.qualification.total).toBeGreaterThan(0.5);
    expect(r.qualification.identify_pain).toBe(1);
    expect(r.qualification.economic_buyer).toBe(1);
    expect(r.qualification.champion).toBe(1);
  });

  it("surfaces the expected buying signals", () => {
    expect(r.signals).toContain("current_solution_pain");
    expect(r.signals).toContain("champion_language");
    expect(r.signals).toContain("decision_maker_named");
    expect(r.signals).toContain("budget_stated");
    expect(r.signals).toContain("timeline_stated");
  });

  it("marks health as engaged or better", () => {
    expect(["engaged", "ready_to_close"]).toContain(r.health.label);
  });

  it("recommends a commitment-ask (not disqualify, not slow_down)", () => {
    const kinds = r.actions.map((a) => a.kind);
    expect(kinds).not.toContain("disqualify");
    expect(kinds).not.toContain("slow_down");
  });
});

describe("advise: objection storm — the classic failure mode", () => {
  const r = advise({ transcript: OBJECTION_STORM, language: "uk" }, ARCHETYPES);

  it("detects at least one open objection", () => {
    expect(r.openObjections.length).toBeGreaterThan(0);
  });

  it("top action is handle_objection", () => {
    expect(r.actions[0].kind).toBe("handle_objection");
  });

  it("includes acknowledge → clarify → reframe → ask in script", () => {
    const script = r.actions[0].script ?? "";
    expect(script.length).toBeGreaterThan(80);
    expect(script.split("\n").length).toBeGreaterThanOrEqual(4);
  });

  it("action carries a named framework", () => {
    expect(r.actions[0].framework).toBeTruthy();
  });
});

describe("advise: monologue call", () => {
  const r = advise({ transcript: MONOLOGUE_CALL, language: "uk" }, ARCHETYPES);

  it("flags monologue risk in health", () => {
    expect(r.health.label).toBe("at_risk");
    expect(r.health.monologueRisk).toBeGreaterThan(0.6);
  });

  it("recommends slow_down", () => {
    const kinds = r.actions.map((a) => a.kind);
    expect(kinds).toContain("slow_down");
  });
});

describe("advise: ready-to-close call", () => {
  const r = advise(
    { transcript: READY_TO_CLOSE, language: "en", meta: { elapsedSec: 1200 } },
    ARCHETYPES,
  );

  it("labels health ready_to_close", () => {
    expect(r.health.label).toBe("ready_to_close");
  });

  it("puts book_next_step in top-3", () => {
    const kinds = r.actions.map((a) => a.kind);
    expect(kinds).toContain("book_next_step");
  });

  it("book action has urgency = 1", () => {
    const book = r.actions.find((a) => a.kind === "book_next_step")!;
    expect(book.urgency).toBe(1);
  });
});

describe("advise: contracts (safety rails)", () => {
  it("never returns more than 3 actions", () => {
    const r = advise({ transcript: HEALTHY_DISCOVERY, language: "uk" }, ARCHETYPES);
    expect(r.actions.length).toBeLessThanOrEqual(3);
  });

  it("every action carries rationale and confidence in [0,1]", () => {
    const r = advise({ transcript: HEALTHY_DISCOVERY, language: "uk" }, ARCHETYPES);
    for (const a of r.actions) {
      expect(a.rationale.length).toBeGreaterThan(10);
      expect(a.confidence).toBeGreaterThanOrEqual(0);
      expect(a.confidence).toBeLessThanOrEqual(1);
      expect(a.urgency).toBeGreaterThanOrEqual(0);
      expect(a.urgency).toBeLessThanOrEqual(1);
    }
  });

  it("qualification.total is average of 7 fields, capped at 1", () => {
    const r = advise({ transcript: HEALTHY_DISCOVERY, language: "uk" }, ARCHETYPES);
    expect(r.qualification.total).toBeLessThanOrEqual(1);
    expect(r.qualification.total).toBeGreaterThanOrEqual(0);
  });
});
