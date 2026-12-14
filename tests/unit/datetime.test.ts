import { describe, expect, it } from "vitest";
import { daysFromNowAt, formatDateTime, parseLocalDateTime, toLocalInputValue } from "@/lib/datetime";

describe("datetime", () => {
  it("parseLocalDateTime interpreta em America/Sao_Paulo", () => {
    expect(parseLocalDateTime("2027-01-15T20:00")?.toISOString()).toBe("2027-01-15T23:00:00.000Z");
    expect(parseLocalDateTime("2027-07-01T00:30")?.toISOString()).toBe("2027-07-01T03:30:00.000Z");
  });

  it("parseLocalDateTime recusa valores inválidos", () => {
    for (const raw of ["", "abc", "2027-02-30T10:00", "2027-13-01T10:00", "2027-01-01T24:00", "2027-01-01"]) {
      expect(parseLocalDateTime(raw), raw).toBeNull();
    }
  });

  it("formatDateTime formata dd/MM/yyyy HH:mm", () => {
    expect(formatDateTime(new Date("2027-01-15T23:00:00.000Z"))).toBe("15/01/2027 20:00");
    expect(formatDateTime(new Date("2027-01-16T02:59:00.000Z"))).toBe("15/01/2027 23:59");
  });

  it("toLocalInputValue é o inverso de parseLocalDateTime", () => {
    const date = parseLocalDateTime("2027-03-09T07:05")!;
    expect(toLocalInputValue(date)).toBe("2027-03-09T07:05");
  });

  it("daysFromNowAt calcula o dia no fuso do app", () => {
    // 2026-12-14 01:00Z = 2026-12-13 22:00 em São Paulo
    const now = new Date("2026-12-14T01:00:00.000Z");
    expect(formatDateTime(daysFromNowAt(30, 20, 0, now))).toBe("12/01/2027 20:00");
    expect(formatDateTime(daysFromNowAt(-1, 20, 0, now))).toBe("12/12/2026 20:00");
  });
});
