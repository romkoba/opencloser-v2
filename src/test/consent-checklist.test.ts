import { describe, it, expect } from "vitest";
import { preDialChecklist, type LeadComplianceSnapshot } from "../features/crm/lib/consent-checklist";

function base(over: Partial<LeadComplianceSnapshot> = {}): LeadComplianceSnapshot {
  return {
    id: "L1",
    dnc: false,
    consentRecordingAt: null,
    optedOutAt: null,
    phone: "+380671112233",
    timezone: "Europe/Kiev",
    jurisdictionAcknowledged: true,
    ...over,
  };
}

describe("preDialChecklist", () => {
  it("demo call ok without consent", () => {
    // Fix time to a legal hour (12:00 Kyiv) so no calling-hours warning fires.
    const r = preDialChecklist(base(), "demo", new Date("2026-09-20T09:00:00Z"));
    expect(r.ok).toBe(true);
    expect(r.blockers).toHaveLength(0);
  });

  it("live call blocked without consent", () => {
    const r = preDialChecklist(base(), "live", new Date("2026-09-20T09:00:00Z"));
    expect(r.ok).toBe(false);
    expect(r.blockers.some((b) => b.code === "consent_missing")).toBe(true);
  });

  it("dnc blocks both modes", () => {
    const r = preDialChecklist(base({ dnc: true }), "demo", new Date("2026-09-20T09:00:00Z"));
    expect(r.blockers.some((b) => b.code === "dnc")).toBe(true);
  });

  it("opted_out survives dnc=false", () => {
    const r = preDialChecklist(
      base({ dnc: false, optedOutAt: "2026-09-19T00:00:00Z" }),
      "demo",
      new Date("2026-09-20T09:00:00Z"),
    );
    expect(r.blockers.some((b) => b.code === "opted_out")).toBe(true);
  });

  it("warns outside 8-21 local", () => {
    // 05:00 Kyiv (UTC+3) = 02:00 UTC.
    const r = preDialChecklist(
      base({ consentRecordingAt: "2026-09-20T00:00:00Z" }),
      "live",
      new Date("2026-09-20T02:00:00Z"),
    );
    expect(r.warnings.some((w) => w.code === "calling_hours")).toBe(true);
  });

  it("warns when jurisdiction not acknowledged", () => {
    const r = preDialChecklist(
      base({ jurisdictionAcknowledged: false, consentRecordingAt: "2026-09-20T00:00:00Z" }),
      "live",
      new Date("2026-09-20T09:00:00Z"),
    );
    expect(r.warnings.some((w) => w.code === "jurisdiction_unacknowledged")).toBe(true);
  });

  it("phone missing blocks live", () => {
    const r = preDialChecklist(
      base({ phone: undefined, consentRecordingAt: "2026-09-20T00:00:00Z" }),
      "live",
      new Date("2026-09-20T09:00:00Z"),
    );
    expect(r.blockers.some((b) => b.code === "phone_missing")).toBe(true);
  });
});
