import { describe, it, expect } from "vitest";
import {
  detectArchetype,
  detectObjections,
  type Archetype,
} from "../features/voice/lib/objection-engine-v2";
import type { TranscriptLine } from "../features/voice/lib/talk-ratio";

// Subset copied from knowledge/recruitment/objection-archetypes-recruitment.json
// to avoid a JSON import in the vitest sandbox.
const ARCHETYPES: Archetype[] = [
  {
    id: "expensive",
    label: "Дорого",
    triggers: ["дорого", "не по бюджету", "ціна"],
    core_response: "Розкласти на вартість місяця та порівняти з ціною бездіяльності",
    framework: "Monthly Cost Reframe",
    urgency: "high",
  },
  {
    id: "no_time",
    label: "Немає часу",
    triggers: ["немає часу", "зайнятий", "завантажений"],
    core_response: "Реальний тайм-бокс та приклад графіка студента який працював",
    framework: "Realistic Time-box Student Schedule Proof",
    urgency: "high",
  },
  {
    id: "competitor",
    label: "Конкурент",
    triggers: ["у конкурента", "half the price", "дешевше"],
    core_response: "Довести цінність через ROI та інтеграцію контекст",
    framework: "Value Diff",
    urgency: "medium",
  },
];

describe("detectArchetype", () => {
  it("returns first matching archetype", () => {
    const arch = detectArchetype("Це занадто дорого для нас зараз", ARCHETYPES);
    expect(arch?.id).toBe("expensive");
  });
  it("returns null when nothing matches", () => {
    expect(detectArchetype("all good", ARCHETYPES)).toBeNull();
  });
});

describe("detectObjections — SALES-DEBRIEF-SCHEMA fixture 1 (unaddressed)", () => {
  it("marks competitor objection as open when agent walks away", () => {
    const transcript: TranscriptLine[] = [
      { role: "model", text: "Пропоную обговорити рішення." },
      { role: "user", text: "У конкурента це half the price." },
      { role: "model", text: "Дякую за ваш час. До побачення." },
    ];
    const r = detectObjections(transcript, ARCHETYPES);
    expect(r.events).toHaveLength(1);
    expect(r.events[0]).toMatchObject({
      archetype: "competitor",
      addressed: false,
      productGap: true,
      severity: "medium",
    });
    expect(r.open).toHaveLength(1);
    expect(r.addressed).toHaveLength(0);
  });
});

describe("detectObjections — evidence-based addressed detection", () => {
  it("marks objection addressed when agent replies with framework tokens", () => {
    const transcript: TranscriptLine[] = [
      { role: "user", text: "Це дорого для мене" },
      {
        role: "model",
        text:
          "Розкласти на вартість місяця легко: це менше кави. Порівняйте з ціною бездіяльності бізнесу",
      },
    ];
    const r = detectObjections(transcript, ARCHETYPES);
    expect(r.events[0]?.archetype).toBe("expensive");
    expect(r.events[0]?.addressed).toBe(true);
    expect(r.addressed).toHaveLength(1);
    expect(r.open).toHaveLength(0);
  });
});

describe("detectObjections — sliding window", () => {
  it("respects WINDOW size (drops ancient objections)", () => {
    const transcript: TranscriptLine[] = [];
    transcript.push({ role: "user", text: "Це дорого" });
    for (let i = 0; i < 40; i++) {
      transcript.push({ role: "model", text: "ok" });
      transcript.push({ role: "user", text: "далі" });
    }
    const r = detectObjections(transcript, ARCHETYPES);
    // The ancient "дорого" objection is out of the 30-line window now.
    expect(r.events).toHaveLength(0);
  });
});
