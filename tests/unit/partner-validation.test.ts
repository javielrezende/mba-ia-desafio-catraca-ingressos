import { describe, expect, it } from "vitest";
import { parsePartnerPurchase } from "@/lib/validation";

describe("parsePartnerPurchase", () => {
  it("parsePartnerPurchase aceita e-mail e cartão válidos", () => {
    expect(parsePartnerPurchase({ buyerEmail: "  Ana@Example.COM ", cardNumber: "4000000000000001", extra: 1 })).toEqual({
      ok: true,
      buyerEmail: "ana@example.com",
      cardNumber: "4000000000000001",
    });
  });

  it("parsePartnerPurchase recusa cartão 123, 15, 17 dígitos e com espaços", () => {
    for (const cardNumber of ["123", "400000000000001", "40000000000000011", "4000 0000 0000 0001", "400000000000000a", "", 4000000000000001]) {
      expect(parsePartnerPurchase({ buyerEmail: "ana@example.com", cardNumber }), String(cardNumber)).toEqual({ ok: false });
    }
  });

  it("parsePartnerPurchase recusa e-mail mal formado, vazio e não-string", () => {
    for (const buyerEmail of ["ana-example.com", "", "   ", 42, `${"a".repeat(250)}@example.com`]) {
      expect(parsePartnerPurchase({ buyerEmail, cardNumber: "4000000000000001" }), String(buyerEmail)).toEqual({ ok: false });
    }
  });

  it("parsePartnerPurchase recusa campo faltando, null, array e número", () => {
    for (const raw of [
      { cardNumber: "4000000000000001" },
      { buyerEmail: "ana@example.com" },
      { buyerEmail: null, cardNumber: "4000000000000001" },
      { buyerEmail: "ana@example.com", cardNumber: null },
      null,
      undefined,
      [],
      ["ana@example.com", "4000000000000001"],
      42,
      "texto",
    ]) {
      expect(parsePartnerPurchase(raw), JSON.stringify(raw)).toEqual({ ok: false });
    }
  });
});
