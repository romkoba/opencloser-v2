/**
 * src/lib/redact.ts
 *
 * PII redactor for anything that leaves the desktop for a cloud LLM.
 * Wire target: `src/lib/redact.ts` — call from `analyze_call_transcript`
 * frontend service and from `copilot_turn` before `invoke(...)`.
 *
 * Roadmap: docs/HARDENING-ROADMAP.md P0 #3.
 *
 * Contract: pure, deterministic, idempotent. `redact(redact(x)) === redact(x)`.
 */

export interface RedactStats {
  emails: number;
  phones: number;
  ipns: number;         // Ukrainian tax id (10 digits)
  cards: number;        // 13-19 digit sequences that pass Luhn
  ips: number;
  urls: number;         // stripped down to origin — path may leak lead names
}

export interface RedactResult {
  text: string;
  stats: RedactStats;
}

// --- primitive patterns ---
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const IP_RE = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g;
// International phone: optional +, optional (), 7..15 digits with spaces/hyphens.
const PHONE_RE = /(?<![\dA-Za-z.])\+?\d(?:[\d\s()\-]{6,17}\d)(?![\d.])/g;
// IPN / tax id (Ukraine): exactly 10 digits, not preceded/followed by another digit.
const IPN_RE = /(?<!\d)\d{10}(?!\d)/g;
// URL — keep protocol + host, drop path/query.
const URL_RE = /\bhttps?:\/\/([^\s/]+)(\/[^\s]*)?/gi;
// Credit-card-like: 13..19 digits (with optional spaces/hyphens).
const CARD_RE = /(?<!\d)(?:\d[ -]?){13,19}(?!\d)/g;

function luhnValid(digits: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = digits.charCodeAt(i) - 48;
    if (n < 0 || n > 9) return false;
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum > 0 && sum % 10 === 0;
}

export function redact(input: string): RedactResult {
  const stats: RedactStats = { emails: 0, phones: 0, ipns: 0, cards: 0, ips: 0, urls: 0 };
  if (!input) return { text: input ?? "", stats };

  let text = input;

  text = text.replace(EMAIL_RE, () => {
    stats.emails += 1;
    return "[EMAIL]";
  });

  text = text.replace(URL_RE, (_m, host: string) => {
    stats.urls += 1;
    return `[URL:${host}]`;
  });

  // Cards first (longer / greedy) — must precede phone/IPN which overlap.
  text = text.replace(CARD_RE, (m: string) => {
    const digits = m.replace(/\D/g, "");
    if (digits.length >= 13 && digits.length <= 19 && luhnValid(digits)) {
      stats.cards += 1;
      return "[CARD]";
    }
    return m;
  });

  text = text.replace(IPN_RE, () => {
    stats.ipns += 1;
    return "[IPN]";
  });

  text = text.replace(PHONE_RE, (m: string) => {
    const digits = m.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) return m;
    stats.phones += 1;
    return "[PHONE]";
  });

  text = text.replace(IP_RE, () => {
    stats.ips += 1;
    return "[IP]";
  });

  return { text, stats };
}

/** Redact each string leaf of an object tree. Preserves shape. */
export function redactDeep<T>(value: T): T {
  if (typeof value === "string") return redact(value).text as unknown as T;
  if (Array.isArray(value)) return value.map((v) => redactDeep(v)) as unknown as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = redactDeep(v);
    return out as unknown as T;
  }
  return value;
}
