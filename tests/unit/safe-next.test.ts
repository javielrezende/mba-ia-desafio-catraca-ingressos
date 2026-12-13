import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";

describe("safeNext", () => {
  it("safeNext aceita /organizador e rejeita //evil.com e http://…", () => {
    expect(safeNext("/organizador")).toBe("/organizador");
    expect(safeNext("/organizador/eventos/evt_1?x=1")).toBe("/organizador/eventos/evt_1?x=1");
    expect(safeNext("//evil.com")).toBeNull();
    expect(safeNext("http://evil.com")).toBeNull();
    expect(safeNext("https://evil.com/organizador")).toBeNull();
    expect(safeNext("/\\evil.com")).toBeNull();
    expect(safeNext("")).toBeNull();
    expect(safeNext(undefined)).toBeNull();
    expect(safeNext(42)).toBeNull();
    expect(safeNext("/ok\nnope")).toBeNull();
  });
});
