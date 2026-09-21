import { describe, it, expect } from "vitest";
import { buildIcs } from "../features/voice/lib/next-step-ics";

describe("buildIcs", () => {
  it("returns null when action or date missing", () => {
    expect(
      buildIcs({ action: "", date: "2026-10-01T10:00:00Z" }, { id: "L1" }),
    ).toBeNull();
    expect(
      buildIcs({ action: "Follow up", date: "" }, { id: "L1" }),
    ).toBeNull();
  });

  it("returns null when date is not parseable", () => {
    expect(
      buildIcs({ action: "Call", date: "not-a-date" }, { id: "L1" }),
    ).toBeNull();
  });

  it("emits BEGIN/END VCALENDAR and one VEVENT", () => {
    const ics = buildIcs(
      { action: "Discovery call", date: "2026-10-01T10:00:00Z", channel: "Zoom" },
      { id: "L42", name: "Roman", company: "innie.pro", email: "roman@innie.pro" },
    )!;
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("END:VCALENDAR");
    expect(ics.match(/BEGIN:VEVENT/g)?.length).toBe(1);
    expect(ics).toContain("SUMMARY:Discovery call — innie.pro");
    expect(ics).toContain("DTSTART:20261001T100000Z");
    expect(ics).toContain("DTEND:20261001T103000Z"); // default 30-min slot
  });

  it("escapes commas and semicolons per RFC 5545", () => {
    const ics = buildIcs(
      { action: "Call: pricing, terms; risks", date: "2026-10-01T10:00:00Z" },
      { id: "L1", company: "Acme; Inc, Ltd" },
    )!;
    expect(ics).toContain("Call: pricing\\, terms\\; risks");
    expect(ics).toContain("Acme\\; Inc\\, Ltd");
  });
});
