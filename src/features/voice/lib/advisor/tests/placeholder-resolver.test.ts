import { describe, it, expect, vi } from "vitest";
import {
  resolveRuntimePlaceholders,
  resolveActionPlaceholders,
  resolveReadoutPlaceholders,
} from "../placeholder-resolver";
import type { AdvisorAction } from "../types";

describe("placeholder-resolver: runtime substitutions", () => {
  it("substitutes known runtime values", () => {
    const text = "Пропоную {next_step}. Вам зручно {date}?";
    const res = resolveRuntimePlaceholders(text, {
      nextStep: "Демо 15 хв",
      date: "вівторок о 14:00",
    });
    expect(res.resolvedText).toBe("Пропоную Демо 15 хв. Вам зручно вівторок о 14:00?");
    expect(res.missingPlaceholders).toHaveLength(0);
  });

  it("identifies missing placeholders", () => {
    const text = "Ціна {price}, економія {hours_saved} годин.";
    const res = resolveRuntimePlaceholders(text, {});
    expect(res.missingPlaceholders).toEqual(["price", "hours_saved"]);
    expect(res.resolvedText).toBe("Ціна {price}, економія {hours_saved} годин.");
  });
});

describe("placeholder-resolver: action resolution", () => {
  const baseAction: AdvisorAction = {
    kind: "make_commitment_ask",
    headline: "Запитай мікро-згоду",
    rationale: "Пояснення чому це потрібно",
    script: "Чи погоджуєтесь, що {pain} це проблема?",
    confidence: 0.8,
    urgency: 0.7,
  };

  it("resolves action when all placeholders present", async () => {
    const resolved = await resolveActionPlaceholders(baseAction, {
      pain: "втрата часу на ручний пошук",
    });
    expect(resolved.script).toBe("Чи погоджуєтесь, що втрата часу на ручний пошук це проблема?");
    expect(resolved.rationale).toBe(baseAction.rationale);
  });

  it("suppresses script but keeps rationale when placeholder is unresolved", async () => {
    const unresAction: AdvisorAction = {
      ...baseAction,
      script: "Інвестиція складає {price}.",
    };
    const onUnresolved = vi.fn();
    const resolved = await resolveActionPlaceholders(
      unresAction,
      {
        kbSearchFn: async () => ({ results: [] }),
      },
      onUnresolved,
    );

    expect(resolved.script).toBeUndefined();
    expect(resolved.rationale).toBe(unresAction.rationale);
    expect(resolved.headline).toBe(unresAction.headline);
    expect(onUnresolved).toHaveBeenCalledWith(
      expect.objectContaining({
        placeholder: "price",
        actionKind: "make_commitment_ask",
      }),
    );
  });

  it("resolves via KB search when provided", async () => {
    const kbAction: AdvisorAction = {
      ...baseAction,
      script: "Наша ціна {price} на місяць.",
    };
    const mockKbSearch = vi.fn(async () => ({
      results: [
        { source: "pricing.md", text: "$499/mo standard plan", score: 0.95 },
      ],
    }));

    const resolved = await resolveActionPlaceholders(kbAction, {
      kbSearchFn: mockKbSearch,
    });

    expect(resolved.script).toContain("$499/mo standard plan");
    expect(resolved.sources).toBeDefined();
    expect(resolved.sources?.[0]?.id).toBe("pricing.md");
  });

  it("resolves readout array in parallel", async () => {
    const actions: AdvisorAction[] = [
      {
        kind: "ask_question",
        headline: "Питання",
        rationale: "Чому",
        script: "Яка ситуація з {pain}?",
        confidence: 0.7,
        urgency: 0.5,
      },
      {
        kind: "slow_down",
        headline: "Пауза",
        rationale: "Багато говориш",
        confidence: 0.9,
        urgency: 0.9,
      },
    ];

    const out = await resolveReadoutPlaceholders(actions, {
      pain: "лідами",
    });

    expect(out).toHaveLength(2);
    expect(out[0].script).toBe("Яка ситуація з лідами?");
    expect(out[1].headline).toBe("Пауза");
  });
});
