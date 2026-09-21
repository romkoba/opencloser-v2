/**
 * src/features/voice/lib/advisor/placeholder-resolver.ts
 *
 * Grounded placeholder resolution for sales advisor scripts.
 * Roadmap: docs/SALES-ADVISOR.md §5 + task requirement #3.
 *
 * Invariant: Every numeric claim (price / guarantee / timeline) or factual token
 * in a script MUST resolve to a verified KB / runtime value.
 * If ANY placeholder in a script cannot be resolved:
 *   - The script is dropped (suppressed)
 *   - The rationale and headline are preserved
 *   - An unresolved audit event callback is dispatched
 *   - The UI does NOT fail closed or crash.
 */

import type { AdvisorAction } from "./types";
import { kbSearch } from "../../../../services/kb.service";

export interface PlaceholderContext {
  productId?: string;
  leadName?: string;
  companyName?: string;
  pain?: string;
  nextStep?: string;
  date?: string;
  knownValues?: Record<string, string>;
  kbSearchFn?: (req: { query: string; domain?: string; k?: number }) => Promise<{
    results: Array<{ source: string; text: string; score: number }>;
  }>;
}

export interface UnresolvedPlaceholderEvent {
  placeholder: string;
  actionKind: AdvisorAction["kind"];
  headline: string;
  productId?: string;
}

export type UnresolvedCallback = (event: UnresolvedPlaceholderEvent) => void;

const PLACEHOLDER_RE = /\{([a-zA-Z0-9_]+)\}/g;
const NUMERIC_PLACEHOLDER_RE = /(price|cost|hour|amount|budget|saving|rate|percent|percentage|timeline|guarantee|inaction|outcome|days?|weeks?|months?)/i;

function isSafeKbValue(placeholder: string, value: string): boolean {
  if (!NUMERIC_PLACEHOLDER_RE.test(placeholder)) return true;
  // Numeric/commercial slots may only receive a KB line containing an explicit
  // measurable value. Free-form prose is suppressed instead of being spoken.
  return /\d/.test(value) || /guarantee|безкоштовн|money[- ]back/i.test(value);
}

/**
 * Synchronous resolution for known runtime values.
 */
export function resolveRuntimePlaceholders(
  text: string,
  context: PlaceholderContext,
): { resolvedText: string; missingPlaceholders: string[] } {
  const missing: string[] = [];
  const resolvedText = text.replace(PLACEHOLDER_RE, (match, key: string) => {
    if (key === "pain" && context.pain) return context.pain;
    if (key === "next_step" && context.nextStep) return context.nextStep;
    if (key === "date" && context.date) return context.date;
    if (key === "lead_name" && context.leadName) return context.leadName;
    if (key === "company" && context.companyName) return context.companyName;
    if (context.knownValues && context.knownValues[key] !== undefined) {
      return context.knownValues[key];
    }
    missing.push(key);
    return match;
  });
  return { resolvedText, missingPlaceholders: missing };
}

/**
 * Resolve placeholders in an action script.
 * If all placeholders resolve, returns action with substituted script and optional KB sources.
 * If any placeholder remains unresolved, suppresses script and fires callback.
 */
export async function resolveActionPlaceholders(
  action: AdvisorAction,
  context: PlaceholderContext = {},
  onUnresolved?: UnresolvedCallback,
): Promise<AdvisorAction> {
  if (!action.script) return action;

  // 1. First pass: runtime values
  const { resolvedText, missingPlaceholders } = resolveRuntimePlaceholders(
    action.script,
    context,
  );

  if (missingPlaceholders.length === 0) {
    return {
      ...action,
      script: resolvedText,
    };
  }

  // 2. Second pass: Try KB search for missing placeholders if a search function or domain is available
  const search = context.kbSearchFn || kbSearch;
  const kbSources: Array<{ id: string; updated_at: string }> = action.sources ? [...action.sources] : [];
  let currentText = resolvedText;
  const stillMissing: string[] = [];

  for (const ph of missingPlaceholders) {
    let resolvedValue: string | null = null;
    try {
      const query = context.productId ? `${context.productId} ${ph}` : ph;
      const res = await search({ query, domain: "sales", k: 1 });
      if (res && res.results && res.results.length > 0) {
        const top = res.results[0];
        // If the top chunk contains meaningful text, extract first relevant line
        const snippet = top.text.trim();
        if (snippet) {
          const candidate = snippet.split("\n")[0].substring(0, 80);
          if (isSafeKbValue(ph, candidate)) {
            resolvedValue = candidate;
            kbSources.push({ id: top.source, updated_at: new Date().toISOString().slice(0, 10) });
          }
        }
      }
    } catch {
      resolvedValue = null;
    }

    if (resolvedValue) {
      currentText = currentText.replace(new RegExp(`\\{${ph}\\}`, "g"), resolvedValue);
    } else {
      stillMissing.push(ph);
    }
  }

  // If still missing any placeholder, suppress script
  if (stillMissing.length > 0) {
    for (const ph of stillMissing) {
      onUnresolved?.({
        placeholder: ph,
        actionKind: action.kind,
        headline: action.headline,
        productId: context.productId,
      });
    }
    // Return action without script (rationale preserved)
    const { script: _, ...rest } = action;
    return {
      ...rest,
      sources: kbSources.length > 0 ? kbSources : undefined,
    };
  }

  return {
    ...action,
    script: currentText,
    sources: kbSources.length > 0 ? kbSources : action.sources,
  };
}

/**
 * Resolve all actions in a readout in parallel.
 */
export async function resolveReadoutPlaceholders(
  actions: readonly AdvisorAction[],
  context: PlaceholderContext = {},
  onUnresolved?: UnresolvedCallback,
): Promise<AdvisorAction[]> {
  return Promise.all(
    actions.map((act) => resolveActionPlaceholders(act, context, onUnresolved)),
  );
}
