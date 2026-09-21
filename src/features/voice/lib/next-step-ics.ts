/**
 * src/features/voice/lib/next-step-ics.ts
 *
 * Convert a `debrief.next_step` block (per SALES-DEBRIEF-SCHEMA §2) into a
 * .ics calendar file for the "Add to calendar" button in PostCallDebrief.
 *
 * Roadmap: docs/HARDENING-ROADMAP.md P1 #11.
 * Wire target: `src/features/voice/lib/next-step-ics.ts`.
 * No new npm dep — RFC 5545 minimal subset is generated in ~50 lines.
 *
 * Contract: pure. Returns `null` when `next_step` is missing/invalid.
 */

export interface NextStep {
  action: string;
  date: string;              // ISO 8601 — a date OR datetime
  channel?: string;
}

export interface LeadRef {
  id: string;
  name?: string;
  company?: string;
  email?: string;
}

const DEFAULT_DURATION_MIN = 30;

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function toIcsStamp(d: Date): string {
  return (
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}` +
    `T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
  );
}

/**
 * Escape per RFC 5545 §3.3.11 — commas, semicolons, backslashes, newlines.
 */
function esc(s: string): string {
  return s
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

export function buildIcs(step: NextStep, lead: LeadRef, opts?: { uidSalt?: string }): string | null {
  if (!step || !step.action || !step.date) return null;
  const start = new Date(step.date);
  if (Number.isNaN(start.getTime())) return null;
  const end = new Date(start.getTime() + DEFAULT_DURATION_MIN * 60_000);

  const summary = lead.company
    ? `${step.action} — ${lead.company}`
    : lead.name
      ? `${step.action} — ${lead.name}`
      : step.action;

  const description = [
    step.channel ? `Channel: ${step.channel}` : null,
    lead.name ? `Lead: ${lead.name}` : null,
    lead.email ? `Email: ${lead.email}` : null,
    "Created by OpenCloser (local, no cloud calendar sync).",
  ]
    .filter(Boolean)
    .join("\n");

  const uid = `${lead.id}-${start.getTime()}-${opts?.uidSalt ?? "opencloser"}@opencloser.local`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//OpenCloser//NextStep//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${toIcsStamp(new Date())}`,
    `DTSTART:${toIcsStamp(start)}`,
    `DTEND:${toIcsStamp(end)}`,
    `SUMMARY:${esc(summary)}`,
    `DESCRIPTION:${esc(description)}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
