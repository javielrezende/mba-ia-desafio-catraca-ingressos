import { describe, expect, it } from "vitest";
import { newTicketCode } from "@/lib/ticket-code";

describe("ticket code", () => {
  it("newTicketCode usa 8 caracteres do alfabeto", () => {
    const codes = new Set<string>();
    for (let i = 0; i < 1000; i++) {
      const code = newTicketCode();
      expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
      codes.add(code);
    }
    expect(codes.size).toBeGreaterThan(990);
  });
});
