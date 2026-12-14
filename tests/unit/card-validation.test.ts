import { describe, expect, it } from "vitest";
import { parseCardNumber, TICKET_MESSAGES } from "@/lib/validation";

describe("parseCardNumber", () => {
  it("parseCardNumber aceita 16 dígitos com espaços", () => {
    expect(parseCardNumber("4000 0000 0000 0001")).toEqual({ ok: true, digits: "4000000000000001", last4: "0001" });
    expect(parseCardNumber("4000000000000004")).toMatchObject({ ok: true, last4: "0004" });
  });

  it("parseCardNumber recusa 123, 15 e 17 dígitos e letras", () => {
    for (const raw of ["123", "400000000000001", "40000000000000011", "4000-0000-0000-0001", "400000000000000a", "", undefined]) {
      expect(parseCardNumber(raw), String(raw)).toEqual({ ok: false, error: TICKET_MESSAGES.cardInvalid });
    }
  });
});
