import { describe, expect, it } from "vitest";
import { CHECKIN_MESSAGES, normalizeTicketCode } from "@/lib/validation";

describe("check-in code", () => {
  it("normalizeTicketCode remove espaços e põe em maiúsculas", () => {
    expect(normalizeTicketCode(" k7q2m9xa ")).toEqual({ ok: true, code: "K7Q2M9XA" });
    expect(normalizeTicketCode("ZZZZZZZZ")).toEqual({ ok: true, code: "ZZZZZZZZ" });
  });

  it("normalizeTicketCode recusa vazio e só espaços", () => {
    for (const raw of ["", "   ", "\t", null, undefined]) {
      expect(normalizeTicketCode(raw)).toEqual({ ok: false, error: "Informe o código do ingresso." });
    }
  });

  it("CHECKIN_MESSAGES são idênticas ao brief", () => {
    expect(CHECKIN_MESSAGES.invalidTicket).toBe("Ingresso inválido para este evento");
    expect(CHECKIN_MESSAGES.eventCancelled).toBe("Evento cancelado");
    expect(CHECKIN_MESSAGES.notConfirmed).toBe("Ingresso não confirmado");
    expect(CHECKIN_MESSAGES.alreadyUsed).toBe("Ingresso já utilizado");
    expect(CHECKIN_MESSAGES.admitted).toBe("Entrada liberada");
  });
});
