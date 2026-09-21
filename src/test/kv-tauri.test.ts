import { describe, it, expect, vi } from "vitest";
import { makeMemoryKv, makeTauriKv } from "../lib/kv-tauri";

describe("makeMemoryKv", () => {
  it("round-trips JSON values", async () => {
    const kv = makeMemoryKv();
    await kv.set("x", { a: 1, b: "two" });
    const out = await kv.get<{ a: number; b: string }>("x");
    expect(out).toEqual({ a: 1, b: "two" });
  });

  it("returns null for missing keys", async () => {
    const kv = makeMemoryKv();
    expect(await kv.get("nope")).toBeNull();
  });

  it("returns null on corrupted JSON", async () => {
    const kv = makeMemoryKv();
    kv.store.set("bad", "{{{ not json");
    expect(await kv.get("bad")).toBeNull();
  });
});

describe("makeTauriKv", () => {
  it("calls kv_get with the right args", async () => {
    const invoke = vi.fn(async (cmd: string, _args: unknown) => {
      if (cmd === "kv_get") return JSON.stringify({ hello: "world" });
      throw new Error("unexpected " + cmd);
    });
    const kv = makeTauriKv(invoke);
    expect(await kv.get("k")).toEqual({ hello: "world" });
    expect(invoke).toHaveBeenCalledWith("kv_get", { key: "k" });
  });

  it("serialises on set", async () => {
    const invoke = vi.fn(async () => undefined);
    const kv = makeTauriKv(invoke);
    await kv.set("k", { a: 1 });
    expect(invoke).toHaveBeenCalledWith("kv_set", { key: "k", value: '{"a":1}' });
  });
});
