/**
 * src/features/crm/lib/consent-checklist.ts
 *
 * Pure-logic pre-dial checklist that returns the exact list of unmet
 * conditions for a given lead. Consumed by the "Call" button in Kanban
 * lead detail and by WarRoom before it opens the relay.
 *
 * Roadmap: docs/HARDENING-ROADMAP.md P0 #4 supporting + docs/COMPLIANCE.md.
 * Wire target: `src/features/crm/lib/consent-checklist.ts`.
 *
 * Mirrors the Rust `compliance-core::assert_callable` gate so the UI can
 * show the reason INLINE without a Tauri round-trip.
 */

export type SessionKind = "demo" | "live";

export interface LeadComplianceSnapshot {
  id: string;
  dnc: boolean;
  consentRecordingAt: string | null;
  optedOutAt: string | null;
  phone?: string;
  timezone?: string;                 // IANA e.g. "Europe/Kiev"
  jurisdictionAcknowledged?: boolean;
}

export type ChecklistItem =
  | { code: "dnc"; message: string }
  | { code: "opted_out"; at: string; message: string }
  | { code: "consent_missing"; message: string }
  | { code: "phone_missing"; message: string }
  | { code: "calling_hours"; localHour: number; message: string }
  | { code: "jurisdiction_unacknowledged"; message: string };

export interface ChecklistResult {
  ok: boolean;
  blockers: ChecklistItem[];
  warnings: ChecklistItem[];
}

const LEGAL_HOUR_MIN = 8;   // TCPA-style default; user MAY override per region.
const LEGAL_HOUR_MAX = 21;  // 9 PM local — inclusive lower, exclusive upper.

function localHour(tz: string | undefined, now = new Date()): number | null {
  if (!tz) return null;
  try {
    const fmt = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      hour12: false,
      timeZone: tz,
    });
    const h = Number.parseInt(fmt.format(now), 10);
    return Number.isFinite(h) ? h : null;
  } catch {
    return null;
  }
}

export function preDialChecklist(
  lead: LeadComplianceSnapshot,
  kind: SessionKind,
  now = new Date(),
): ChecklistResult {
  const blockers: ChecklistItem[] = [];
  const warnings: ChecklistItem[] = [];

  if (lead.dnc) {
    blockers.push({
      code: "dnc",
      message: `Lead ${lead.id} is Do Not Call. Blocked for demo AND live.`,
    });
  }
  if (lead.optedOutAt) {
    blockers.push({
      code: "opted_out",
      at: lead.optedOutAt,
      message: `Lead ${lead.id} opted out at ${lead.optedOutAt}. Clearing DNC does NOT unblock — requires GDPR-erase.`,
    });
  }
  if (kind === "live" && !lead.consentRecordingAt) {
    blockers.push({
      code: "consent_missing",
      message: `Lead ${lead.id} has no recorded recording consent. Live session blocked. Run demo mode or record consent first.`,
    });
  }
  if (kind === "live" && !lead.phone) {
    blockers.push({
      code: "phone_missing",
      message: `Lead ${lead.id} has no phone number. Live dial impossible.`,
    });
  }

  const h = localHour(lead.timezone, now);
  if (h != null && (h < LEGAL_HOUR_MIN || h >= LEGAL_HOUR_MAX)) {
    warnings.push({
      code: "calling_hours",
      localHour: h,
      message: `Lead's local time is ${h}:00 — outside the ${LEGAL_HOUR_MIN}:00-${LEGAL_HOUR_MAX}:00 window commonly required by regulators. Reschedule.`,
    });
  }

  if (kind === "live" && lead.jurisdictionAcknowledged !== true) {
    warnings.push({
      code: "jurisdiction_unacknowledged",
      message:
        "You have not acknowledged that this lead's jurisdiction permits AI cold-calling. Confirm before dialing.",
    });
  }

  return { ok: blockers.length === 0, blockers, warnings };
}
