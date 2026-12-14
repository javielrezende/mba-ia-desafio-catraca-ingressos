import { describe, expect, it } from "vitest";
import { centsToInputValue, formatBRL, parseBRLToCents } from "@/lib/money";

describe("money", () => {
  it("parseBRLToCents aceita 100, 100,00, 100.00 e 1.234,56", () => {
    expect(parseBRLToCents("100")).toBe(10000);
    expect(parseBRLToCents("100,00")).toBe(10000);
    expect(parseBRLToCents("100.00")).toBe(10000);
    expect(parseBRLToCents("1.234,56")).toBe(123456);
    expect(parseBRLToCents("100,5")).toBe(10050);
    expect(parseBRLToCents("1234,56")).toBe(123456);
    expect(parseBRLToCents(" R$ 30,00 ")).toBe(3000);
    expect(parseBRLToCents("0,00")).toBe(0);
    expect(parseBRLToCents("1.000.000,00")).toBe(100_000_000);
  });

  it("parseBRLToCents recusa vazio, abc, 1,234 e 0,001", () => {
    for (const raw of ["", "  ", "abc", "1,234", "0,001", "-5", "1.2.3", "12,", ",5", "1e3"]) {
      expect(parseBRLToCents(raw), raw).toBeNull();
    }
  });

  it("formatBRL usa espaço comum", () => {
    expect(formatBRL(35000)).toBe("R$ 350,00");
    expect(formatBRL(10000)).toBe("R$ 100,00");
    expect(formatBRL(123456)).toBe("R$ 1.234,56");
    expect(formatBRL(35000)).not.toContain(" ");
  });

  it("centsToInputValue devolve o valor do campo", () => {
    expect(centsToInputValue(10000)).toBe("100,00");
    expect(centsToInputValue(10050)).toBe("100,50");
    expect(centsToInputValue(5)).toBe("0,05");
  });
});
