/**
 * src/lib/token-budget.ts
 *
 * Daily / weekly cost cap per provider. Prevents a runaway WarRoom session
 * from burning the founder's whole Gemini / OpenAI quota in one afternoon.
 *
 * Roadmap: docs/HARDENING-ROADMAP.md P0 #2.
 * Wire target: `src/lib/token-budget.ts`.
 *
 * Storage: `invoke("kv_get" / "kv_set", …)` — the Tauri KV wrapper.
 *
 * Contract: fail-CLOSED. If storage read fails, assertWithinBudget rejects.
 */

export type ProviderId = "gemini" | "openai" | "elevenlabs" | "cartesia" | "deepgram";

export interface BudgetLimit {
  perCallTokens?: number;
  dailyTokens: number;
  weeklyTokens: number;
}

export interface BudgetSpent {
  provider: ProviderId;
  dayKey: string;     // YYYY-MM-DD (UTC)
  weekKey: string;    // YYYY-Www (ISO week, UTC)
  dayTokens: number;
  weekTokens: number;
}

export interface KvBackend {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T): Promise<void>;
}

export class BudgetExceededError extends Error {
  constructor(
    public readonly provider: ProviderId,
    public readonly scope: "per_call" | "day" | "week",
    public readonly requested: number,
    public readonly limit: number,
    public readonly spent: number,
  ) {
    super(
      `Budget exceeded (${provider}, ${scope}): requested ${requested}, limit ${limit}, spent ${spent}`,
    );
    this.name = "BudgetExceededError";
  }
}

/** Default limits — conservative for a founder-tier account. Override per Settings. */
export const DEFAULT_LIMITS: Record<ProviderId, BudgetLimit> = {
  gemini: { perCallTokens: 30_000, dailyTokens: 300_000, weeklyTokens: 1_500_000 },
  openai: { perCallTokens: 30_000, dailyTokens: 200_000, weeklyTokens: 1_000_000 },
  elevenlabs: { perCallTokens: 20_000, dailyTokens: 150_000, weeklyTokens: 750_000 },
  cartesia: { perCallTokens: 20_000, dailyTokens: 150_000, weeklyTokens: 750_000 },
  deepgram: { perCallTokens: 20_000, dailyTokens: 150_000, weeklyTokens: 750_000 },
};

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function utcDayKey(d = new Date()): string {
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/** ISO 8601 week number (UTC). */
export function utcWeekKey(d = new Date()): string {
  const tmp = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${tmp.getUTCFullYear()}-W${pad2(week)}`;
}

function key(provider: ProviderId): string {
  return `budget:${provider}`;
}

async function readSpent(kv: KvBackend, provider: ProviderId): Promise<BudgetSpent> {
  const now = new Date();
  const day = utcDayKey(now);
  const week = utcWeekKey(now);
  const prior = await kv.get<BudgetSpent>(key(provider));
  if (!prior) return { provider, dayKey: day, weekKey: week, dayTokens: 0, weekTokens: 0 };
  return {
    provider,
    dayKey: day,
    weekKey: week,
    dayTokens: prior.dayKey === day ? prior.dayTokens : 0,
    weekTokens: prior.weekKey === week ? prior.weekTokens : 0,
  };
}

export async function assertWithinBudget(
  kv: KvBackend,
  provider: ProviderId,
  estimatedTokens: number,
  limits: BudgetLimit = DEFAULT_LIMITS[provider],
): Promise<BudgetSpent> {
  const spent = await readSpent(kv, provider);
  if (limits.perCallTokens && estimatedTokens > limits.perCallTokens) {
    throw new BudgetExceededError(provider, "per_call", estimatedTokens, limits.perCallTokens, 0);
  }
  if (spent.dayTokens + estimatedTokens > limits.dailyTokens) {
    throw new BudgetExceededError(
      provider,
      "day",
      estimatedTokens,
      limits.dailyTokens,
      spent.dayTokens,
    );
  }
  if (spent.weekTokens + estimatedTokens > limits.weeklyTokens) {
    throw new BudgetExceededError(
      provider,
      "week",
      estimatedTokens,
      limits.weeklyTokens,
      spent.weekTokens,
    );
  }
  return spent;
}

/** Call this AFTER a successful provider round-trip with the ACTUAL usage. */
export async function recordSpend(
  kv: KvBackend,
  provider: ProviderId,
  actualTokens: number,
): Promise<void> {
  const spent = await readSpent(kv, provider);
  spent.dayTokens += actualTokens;
  spent.weekTokens += actualTokens;
  await kv.set(key(provider), spent);
}
