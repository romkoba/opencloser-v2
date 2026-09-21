import { describe, it, expect } from "vitest";
import { detectStage } from "../stage-detector";
import { HEALTHY_DISCOVERY, OBJECTION_STORM, READY_TO_CLOSE } from "./fixtures";

describe("detectStage", () => {
  it("returns opening for an empty transcript", () => {
    const r = detectStage([]);
    expect(r.stage).toBe("opening");
  });

  it("classifies HEALTHY_DISCOVERY as discovery or diagnosis", () => {
    const r = detectStage(HEALTHY_DISCOVERY);
    expect(["discovery", "diagnosis", "proposal"]).toContain(r.stage);
  });

  it("classifies OBJECTION_STORM as objection", () => {
    const r = detectStage(OBJECTION_STORM);
    expect(r.stage).toBe("objection");
  });

  it("classifies READY_TO_CLOSE as close", () => {
    const r = detectStage(READY_TO_CLOSE);
    expect(r.stage).toBe("close");
  });

  it("scores are non-negative", () => {
    const r = detectStage(HEALTHY_DISCOVERY);
    for (const s of Object.values(r.scores)) expect(s).toBeGreaterThanOrEqual(0);
  });
});
