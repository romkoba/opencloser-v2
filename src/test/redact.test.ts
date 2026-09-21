import { describe, it, expect } from "vitest";
import { redact, redactDeep } from "../lib/redact";

describe("redact: emails", () => {
  it("masks a plain email", () => {
    const r = redact("Contact roman@innie.pro tomorrow");
    expect(r.text).toBe("Contact [EMAIL] tomorrow");
    expect(r.stats.emails).toBe(1);
  });
  it("masks multiple emails", () => {
    const r = redact("a@b.com and c@d.io");
    expect(r.stats.emails).toBe(2);
  });
});

describe("redact: phones", () => {
  it("masks a Ukrainian mobile", () => {
    const r = redact("Call +380 (67) 123-45-67 please");
    expect(r.text).toContain("[PHONE]");
    expect(r.stats.phones).toBe(1);
  });
  it("does not mask short numbers", () => {
    const r = redact("Room 42 on floor 3");
    expect(r.stats.phones).toBe(0);
  });
});

describe("redact: IPN (Ukrainian tax id)", () => {
  it("masks exactly 10-digit sequence", () => {
    const r = redact("IPN 1234567890 belongs to lead");
    expect(r.text).toContain("[IPN]");
    expect(r.stats.ipns).toBe(1);
  });
  it("does not touch 9- or 11-digit sequences (unless they trip phone/card)", () => {
    const r = redact("Order 123456789");
    expect(r.stats.ipns).toBe(0);
  });
});

describe("redact: credit cards (Luhn)", () => {
  it("masks a Luhn-valid Visa test card", () => {
    // 4111 1111 1111 1111 is the canonical Visa test PAN (Luhn-valid).
    const r = redact("Card: 4111 1111 1111 1111 expires 12/28");
    expect(r.text).toContain("[CARD]");
    expect(r.stats.cards).toBe(1);
  });
  it("leaves Luhn-invalid digit blobs alone", () => {
    const r = redact("Serial 1234567890123456");
    expect(r.stats.cards).toBe(0);
  });
});

describe("redact: URLs and IPs", () => {
  it("keeps origin, strips path", () => {
    const r = redact("See https://innie.pro/leads/roman/private?token=x");
    expect(r.text).toContain("[URL:innie.pro]");
    expect(r.text).not.toContain("private");
    expect(r.stats.urls).toBe(1);
  });
  it("masks bare IPv4", () => {
    const r = redact("host 192.168.1.42 offline");
    expect(r.text).toContain("[IP]");
    expect(r.stats.ips).toBe(1);
  });
});

describe("redact: idempotence", () => {
  it("redact(redact(x)) === redact(x)", () => {
    const src = "roman@innie.pro at +380671112233";
    const once = redact(src).text;
    const twice = redact(once).text;
    expect(twice).toBe(once);
  });
});

describe("redactDeep", () => {
  it("recurses into arrays and objects", () => {
    const out = redactDeep({
      lead: "roman@innie.pro",
      meta: { phones: ["+380671112233"], note: "ipn 1234567890" },
    });
    expect(JSON.stringify(out)).not.toContain("innie.pro");
    expect(JSON.stringify(out)).toContain("[EMAIL]");
    expect(JSON.stringify(out)).toContain("[IPN]");
  });
});
