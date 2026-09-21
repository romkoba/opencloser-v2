import { describe, it, expect, beforeEach } from "vitest";
import {
  assertWithinBudget,
  recordSpend,
  BudgetExceededError,
  utcDayKey,
  utcWeekKey,
  DEFAULT_LIMITS,
  type KvBackend,
} from "../lib/token-budget";

function memKv(): KvBackend & { store: Map<string, unknown> } {
  const store = new Map<string, unknown>();
  return {
    store,
    async get<T>(k: string) {
      return (store.get(k) as T) ?? null;
    },
    async set<T>(k: string, v: T) {
      store.set(k, v);
    },
  };
}

describe("utc keys", () => {
  it("dayKey is stable YYYY-MM-DD", () => {
    const k = utcDayKey(new Date(Date.UTC(2026, 8, 20, 12, 0, 0)));
    expect(k).toBe("2026-09-20");
  });
  it("weekKey is ISO YYYY-Www", () => {
    const k = utcWeekKey(new Date(Date.UTC(2026, 8, 20, 12, 0, 0)));
    expect(k).toMatch(/^2026-W\d{2}$/);
  });
});

describe("assertWithinBudget", () => {
  let kv: ReturnType<typeof memKv>;
  beforeEach(() => {
    kv = memKv();
  });

  it("allows a small call under all limits", async () => {
    await expect(assertWithinBudget(kv, "gemini", 1_000)).resolves.toBeTruthy();
  });

  it("rejects a per-call blowout", async () => {
    await expect(
      assertWithinBudget(kv, "gemini", DEFAULT_LIMITS.gemini.perCallTokens! + 1),
    ).rejects.toBeInstanceOf(BudgetExceededError);
  });

  it("rejects when daily cap would be exceeded", async () => {
    await recordSpend(kv, "gemini", DEFAULT_LIMITS.gemini.dailyTokens - 500);
    await expect(assertWithinBudget(kv, "gemini", 1_000)).rejects.toMatchObject({
      scope: "day",
    });
  });

  it("rejects when weekly cap would be exceeded", async () => {
    const weeklyOnlyLimits = {
      ...DEFAULT_LIMITS.gemini,
      dailyTokens: DEFAULT_LIMITS.gemini.weeklyTokens + 1_000,
    };
    await recordSpend(kv, "gemini", DEFAULT_LIMITS.gemini.weeklyTokens - 500);
    await expect(assertWithinBudget(kv, "gemini", 1_000, weeklyOnlyLimits)).rejects.toMatchObject({
      scope: "week",
    });
  });

  it("resets day counter on a new UTC day", async () => {
    // Seed a stale record with yesterday's day key but this week.
    const spent = {
      provider: "gemini",
      dayKey: "1999-01-01",
      weekKey: utcWeekKey(),
      dayTokens: DEFAULT_LIMITS.gemini.dailyTokens,
      weekTokens: 10,
    };
    kv.store.set("budget:gemini", spent);
    await expect(assertWithinBudget(kv, "gemini", 500)).resolves.toBeTruthy();
  });
});
