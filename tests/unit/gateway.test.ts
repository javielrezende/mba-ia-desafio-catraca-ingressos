import { describe, expect, it } from "vitest";
import { decidePayment, delayScale, FAST_DELAY_MS, SLOW_DELAY_MS } from "@/server/gateway/simulated";

describe("gateway simulado", () => {
  it("decidePayment segue a tabela de finais", () => {
    const cases: Array<[string, "approve" | "decline", { min: number; max: number }]> = [
      ["0001", "approve", FAST_DELAY_MS],
      ["0002", "decline", FAST_DELAY_MS],
      ["0003", "approve", SLOW_DELAY_MS],
      ["0004", "decline", SLOW_DELAY_MS],
      ["0005", "decline", FAST_DELAY_MS],
      ["9999", "decline", FAST_DELAY_MS],
    ];
    for (const [last4, outcome, window] of cases) {
      for (const r of [0, 0.5, 0.999999, 1]) {
        const d = decidePayment(last4, () => r);
        expect(d.outcome, last4).toBe(outcome);
        expect(d.delayMs).toBeGreaterThanOrEqual(window.min);
        expect(d.delayMs).toBeLessThanOrEqual(window.max);
      }
    }
    expect(FAST_DELAY_MS.min).toBeGreaterThanOrEqual(2000);
    expect(FAST_DELAY_MS.max).toBeLessThanOrEqual(5000);
    expect(SLOW_DELAY_MS.min).toBeGreaterThanOrEqual(30000);
    expect(SLOW_DELAY_MS.max).toBeLessThanOrEqual(40000);
  });

  it("delayScale padrão 1 e inválido vira 1", () => {
    expect(delayScale(undefined)).toBe(1);
    expect(delayScale("")).toBe(1);
    expect(delayScale("abc")).toBe(1);
    expect(delayScale("0")).toBe(1);
    expect(delayScale("-2")).toBe(1);
    expect(delayScale("0.01")).toBe(0.01);
    expect(delayScale("1")).toBe(1);
  });
});
